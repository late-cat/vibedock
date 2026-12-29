//! Random makers, teams, remixes, players and sessions, through both contracts. Whatever happens, no money may appear or go missing.
extern crate std;

use super::{test::*, *};
use proptest::prelude::*;
use soroban_sdk::Vec as List;
use std::vec::Vec;
use vibedock::{Listing, Origin, Parent, Split, PASS_SECONDS};

/// A game: how its team shares, the royalty it asks for, and which earlier game it remixes, if that one allows it.
type Plan = (Vec<u32>, u32, Option<usize>);
/// A player: sessions as (game, seconds), and whether the player finishes the pass or leaves it behind.
type Visit = (Vec<(usize, u64)>, bool);

fn plan() -> impl Strategy<Value = Plan> {
    (prop::collection::vec(1..2_500u32, 0..4), 0..=5_000u32, prop::option::of(0..6usize))
}
fn visit() -> impl Strategy<Value = Visit> {
    (prop::collection::vec((0..6usize, 0..1_500u64), 0..8), any::<bool>())
}

proptest! {
    #![proptest_config(ProptestConfig { cases: 200, failure_persistence: None, ..ProptestConfig::default() })]

    #[test]
    fn random_passes_never_make_or_lose_money(
        plans in prop::collection::vec(plan(), 1..6),
        visits in prop::collection::vec(visit(), 1..5),
    ) {
        let w = world();
        let mut makers: Vec<Address> = Vec::new();
        let mut games: Vec<(u32, u32)> = Vec::new();
        for (shares, royalty_bps, parent) in &plans {
            let mut splits = List::new(&w.env);
            let mut rest = 10_000;
            for bps in shares {
                let to = w.person(0);
                splits.push_back(Split { to: to.clone(), bps: *bps });
                makers.push(to);
                rest -= bps;
            }
            let owner = w.person(0);
            splits.push_back(Split { to: owner.clone(), bps: rest });
            makers.push(owner.clone());
            let listing = Listing { splits, royalty_bps: *royalty_bps, ..w.listing(&owner) };
            let remix = parent.and_then(|p| games.get(p)).map(|&(game, bps)| Origin::RemixOf(Parent { game, bps }));
            // refused if the original takes no remixes or the line is too long; then it is listed as an original
            let id = match remix.map(|origin| w.app.try_publish(&owner, &listing, &origin)) {
                Some(Ok(Ok(id))) => id,
                _ => w.app.publish(&owner, &listing, &Origin::Original),
            };
            games.push((id, *royalty_bps));
        }

        let price = PRICE * RATE;
        let mut spent = 0;
        let mut players = Vec::new();
        for (sessions, finishes) in &visits {
            let (wallet, browser) = (w.person(price), w.person(0));
            w.till.buy_pass(&wallet, &browser);
            let mut logged = 0;
            for (game, seconds) in sessions {
                w.wait(*seconds);
                // refused if it is no time at all or more than the pass holds; it must then change nothing
                if w.app.try_log_play(&browser, &games[game % games.len()].0, seconds).is_ok() {
                    logged += seconds;
                }
            }
            prop_assert_eq!(w.app.pass(&browser).unwrap().seconds, logged);
            players.push((wallet, browser, logged, *finishes));
        }
        // while passes are open, there is XLM behind every test dollar
        prop_assert_eq!(w.xlm.balance(&w.till.address), w.dollar.balance(&w.app.address) * RATE);

        for finishing in [true, false] {
            if !finishing {
                w.wait(PASS_SECONDS);
            }
            for (wallet, browser, logged, _) in players.iter().filter(|p| p.3 == finishing) {
                let back = if finishing { w.till.finish(browser) } else { w.till.finish_old(browser) };
                let used = *logged as i128 * 1000000 / 60;
                prop_assert_eq!(back, (PRICE - used) * RATE);
                prop_assert_eq!(w.xlm.balance(wallet), back);
                prop_assert!(w.till.try_finish(browser).is_err()); // never twice
                spent += used;
            }
        }

        // what the players spent is exactly what the makers and the platform are owed, and exactly what they can take out
        makers.push(w.admin.clone());
        let owed: i128 = makers.iter().map(|m| w.app.balance(m)).sum();
        prop_assert_eq!(owed, spent);
        prop_assert_eq!(w.xlm.balance(&w.till.address), spent * RATE);
        for maker in &makers {
            let earned = w.app.balance(maker);
            if earned > 0 {
                prop_assert_eq!(w.till.cash_out(maker), earned * RATE);
            }
            prop_assert_eq!(w.xlm.balance(maker), earned * RATE);
        }
        w.nothing_is_left_over();
    }
}
