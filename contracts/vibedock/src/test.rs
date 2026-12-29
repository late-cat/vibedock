extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    vec,
};

const PRICE: i128 = 5_0000000;
/// Ten cents.
const PER_MINUTE: i128 = 1000000;
const FEE_BPS: u32 = 500;
const START: u64 = 1_800_000_000;

struct World {
    env: Env,
    app: VibeDockClient<'static>,
    token: TokenClient<'static>,
    admin: Address,
}

fn world() -> World {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(START);
    let admin = Address::generate(&env);
    let asset = env.register_stellar_asset_contract_v2(admin.clone()).address();
    let id = env.register(VibeDock, (Config { admin: admin.clone(), token: asset.clone(), price: PRICE, per_minute: PER_MINUTE, fee_bps: FEE_BPS, cashier: None },));
    World { app: VibeDockClient::new(&env, &id), token: TokenClient::new(&env, &asset), admin, env }
}

impl World {
    fn person(&self, money: i128) -> Address {
        let a = Address::generate(&self.env);
        if money > 0 {
            StellarAssetClient::new(&self.env, &self.token.address).mint(&a, &money);
        }
        a
    }
    fn listing(&self, splits: Vec<Split>) -> Listing {
        let text = |s| String::from_str(&self.env, s);
        Listing {
            title: text("A game"),
            url: text("https://example.com/"),
            about: text("What it is"),
            cover: text("https://example.com/cover.jpg"),
            source: text("https://example.com/source"),
            splits,
            royalty_bps: 0,
        }
    }
    fn publish(&self, owner: &Address, splits: Vec<Split>) -> u32 {
        self.app.publish(owner, &self.listing(splits), &Origin::Original)
    }
    /// A game with one owner, open to remixes at `royalty_bps`, itself a remix if it has an origin.
    fn line(&self, royalty_bps: u32, origin: Origin) -> (Address, u32) {
        let o = self.person(0);
        let listing = Listing { royalty_bps, ..self.listing(vec![&self.env, Split { to: o.clone(), bps: BPS }]) };
        let id = self.app.publish(&o, &listing, &origin);
        (o, id)
    }
    fn solo(&self) -> (Address, u32) {
        let o = self.person(0);
        let id = self.publish(&o, vec![&self.env, Split { to: o.clone(), bps: BPS }]);
        (o, id)
    }
    fn player(&self) -> Address {
        let p = self.person(PRICE);
        self.app.open_pass(&p, &p);
        p
    }
    fn wait(&self, s: u64) {
        let now = self.env.ledger().timestamp();
        self.env.ledger().set_timestamp(now + s);
    }
}

#[test]
fn a_pass_pays_for_minutes_played_and_the_rest_comes_back() {
    let w = world();
    let ((a, ga), (b, gb)) = (w.solo(), w.solo());
    let (c, _unplayed) = w.solo();
    let p = w.player();
    w.wait(1000);
    w.app.log_play(&p, &ga, &360);
    w.app.log_play(&p, &gb, &240);
    let refund = w.app.settle(&p);
    // ten minutes are a dollar: five cents for the platform, the rest by time
    assert_eq!(refund, Refund { to: p.clone(), amount: 4_0000000 });
    assert_eq!(w.token.balance(&p), 4_0000000);
    assert_eq!(w.app.balance(&w.admin), 500000);
    assert_eq!(w.app.balance(&a), 5700000);
    assert_eq!(w.app.balance(&b), 3800000);
    assert_eq!(w.app.balance(&c), 0);
    assert_eq!(w.app.withdraw(&a, &a), 5700000);
    assert_eq!(w.token.balance(&a), 5700000);
    assert_eq!(w.app.try_withdraw(&a, &a), Err(Ok(Error::NothingToWithdraw)));
}

#[test]
fn a_few_seconds_cost_a_fraction_of_a_cent() {
    let w = world();
    let (o, g) = w.solo();
    let p = w.player();
    w.wait(4);
    w.app.log_play(&p, &g, &4);
    w.app.settle(&p);
    assert_eq!(w.token.balance(&p), PRICE - 66666);
    assert_eq!(w.app.balance(&o) + w.app.balance(&w.admin), 66666);
}

#[test]
fn a_pass_never_costs_more_than_it_holds() {
    let w = world();
    let ((a, ga), (_, gb)) = (w.solo(), w.solo());
    let p = w.player();
    w.wait(10_000);
    // five dollars at ten cents a minute are fifty minutes
    assert_eq!(w.app.try_log_play(&p, &ga, &3001), Err(Ok(Error::PassUsedUp)));
    w.app.log_play(&p, &ga, &3000);
    assert_eq!(w.app.try_log_play(&p, &gb, &1), Err(Ok(Error::PassUsedUp)));
    assert_eq!(w.app.settle(&p).amount, 0);
    assert_eq!((w.token.balance(&p), w.app.balance(&a)), (0, 4_7500000));
}

#[test]
fn a_team_is_paid_by_its_shares() {
    let w = world();
    let (dev, art, sound) = (w.person(0), w.person(0), w.person(0));
    let g = w.publish(
        &dev,
        vec![
            &w.env,
            Split { to: dev.clone(), bps: 7_000 },
            Split { to: art.clone(), bps: 2_000 },
            Split { to: sound.clone(), bps: 1_000 },
        ],
    );
    let p = w.player();
    w.wait(600);
    w.app.log_play(&p, &g, &600);
    w.app.settle(&p);
    assert_eq!(w.app.balance(&dev), 6650000);
    assert_eq!(w.app.balance(&art), 1900000);
    assert_eq!(w.app.balance(&sound), 950000);
}

#[test]
fn playtime_cannot_exceed_real_time() {
    let w = world();
    let ((_, ga), (_, gb)) = (w.solo(), w.solo());
    let p = w.player();
    w.wait(60);
    assert_eq!(w.app.try_log_play(&p, &ga, &61), Err(Ok(Error::MoreThanElapsed)));
    w.app.log_play(&p, &ga, &40);
    // two games at once do not make time run twice as fast
    assert_eq!(w.app.try_log_play(&p, &gb, &21), Err(Ok(Error::MoreThanElapsed)));
    assert_eq!(w.app.try_log_play(&p, &gb, &u64::MAX), Err(Ok(Error::BadPlaytime)));
    assert_eq!(w.app.try_log_play(&p, &gb, &0), Err(Ok(Error::BadPlaytime)));
}

#[test]
fn a_pass_pays_once() {
    let w = world();
    let (_, g) = w.solo();
    let p = w.player();
    w.wait(5);
    w.app.log_play(&p, &g, &5);
    w.app.settle(&p);
    assert_eq!(w.app.try_settle(&p), Err(Ok(Error::NoOpenPass)));
    assert_eq!(w.app.try_log_play(&p, &g, &1), Err(Ok(Error::NoOpenPass)));
}

#[test]
fn farming_your_own_game_loses_the_fee() {
    let w = world();
    let (cheat, g) = w.solo();
    StellarAssetClient::new(&w.env, &w.token.address).mint(&cheat, &PRICE);
    w.app.open_pass(&cheat, &cheat);
    w.wait(1200);
    w.app.log_play(&cheat, &g, &1200);
    w.app.settle(&cheat);
    w.app.withdraw(&cheat, &cheat);
    // twenty minutes are two dollars, and five percent of that is gone
    assert_eq!(w.token.balance(&cheat), PRICE - 1000000);
}

#[test]
fn an_unplayed_pass_goes_back_to_whoever_paid() {
    let w = world();
    let (friend, p) = (w.person(PRICE), w.person(0));
    w.app.open_pass(&friend, &p);
    assert_eq!(w.app.try_open_pass(&friend, &p), Err(Ok(Error::PassAlreadyOpen)));
    w.app.settle(&p);
    assert_eq!(w.token.balance(&friend), PRICE);
    assert_eq!(w.token.balance(&p), 0);
}

#[test]
fn only_the_player_settles_early_and_anyone_settles_late() {
    let w = world();
    let (o, g) = w.solo();
    let p = w.player();
    w.wait(60);
    w.app.log_play(&p, &g, &60);
    w.env.set_auths(&[]);
    assert!(w.app.try_settle(&p).is_err());
    assert!(w.app.pass(&p).is_some());
    w.wait(PASS_SECONDS);
    w.app.settle(&p);
    assert_eq!(w.app.balance(&o), 950000);
    assert_eq!(w.token.balance(&p), PRICE - PER_MINUTE);
}

#[test]
fn nobody_acts_for_somebody_else() {
    let w = world();
    let (o, g) = w.solo();
    let p = w.player();
    w.wait(50);
    w.env.set_auths(&[]);
    assert!(w.app.try_log_play(&p, &g, &10).is_err());
    assert!(w.app.try_withdraw(&o, &o).is_err());
    assert!(w.app.try_set_hidden(&g, &true).is_err());
    assert_eq!(w.app.pass(&p).unwrap().seconds, 0);
}

#[test]
fn closing_or_hiding_a_game_never_takes_earned_money() {
    let w = world();
    let (o, g) = w.solo();
    let p = w.player();
    w.wait(80);
    w.app.log_play(&p, &g, &60);
    let old = w.app.game(&g);
    w.app.update(&g, &old.listing, &false);
    w.app.set_hidden(&g, &true);
    assert_eq!(w.app.try_log_play(&p, &g, &5), Err(Ok(Error::GameClosed)));
    w.app.settle(&p);
    assert_eq!(w.app.balance(&o), 950000);
}

#[test]
fn bad_listings_are_refused() {
    let w = world();
    let o = w.person(0);
    let e = &w.env;
    let s = |bps: u32| Split { to: o.clone(), bps };
    for bad in [vec![e], vec![e, s(9_999)], vec![e, s(BPS), s(1)], vec![e, s(0), s(BPS)], vec![e, s(u32::MAX), s(2)]] {
        assert_eq!(w.app.try_publish(&o, &w.listing(bad), &Origin::Original), Err(Ok(Error::BadSplits)));
    }
    let good = w.listing(vec![e, s(BPS)]);
    let untitled = Listing { title: String::from_str(e, ""), ..good.clone() };
    assert_eq!(w.app.try_publish(&o, &untitled, &Origin::Original), Err(Ok(Error::BadText)));
    let greedy = Listing { royalty_bps: MAX_ROYALTY_BPS + 1, ..good };
    assert_eq!(w.app.try_publish(&o, &greedy, &Origin::Original), Err(Ok(Error::BadRoyalty)));
    assert_eq!(w.app.game_count(), 0);
}

/// Many players, awkward playtimes, uneven teams: every unit paid in is still accounted for.
#[test]
fn no_money_is_made_or_lost() {
    let w = world();
    let mut people = std::vec::Vec::new();
    let mut games = std::vec::Vec::new();
    for i in 0..5u32 {
        let (a, b) = (w.person(0), w.person(0));
        let cut = 3_333 + i * 7;
        games.push(w.publish(&a, vec![&w.env, Split { to: a.clone(), bps: cut }, Split { to: b.clone(), bps: BPS - cut }]));
        people.push(a);
        people.push(b);
    }
    for i in 0..4u32 {
        let game = games[i as usize];
        let parent = w.app.game(&game);
        let bps = 1_234 + i * 11;
        w.app.update(&game, &Listing { royalty_bps: bps, ..parent.listing }, &true);
        let (a, g) = w.line(777, Origin::RemixOf(Parent { game, bps }));
        people.push(a);
        games.push(g);
    }
    let mut seed: u64 = 42;
    let mut next = |n: u64| {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        (seed >> 33) % n
    };
    let mut kept = 0;
    for _ in 0..25 {
        let p = w.player();
        w.wait(10_000);
        for _ in 0..(1 + next(6)) {
            w.app.log_play(&p, &games[next(9) as usize], &(1 + next(499)));
        }
        let back = w.app.settle(&p).amount;
        assert_eq!(w.token.balance(&p), back);
        kept += PRICE - back;
        let owed: i128 = people.iter().map(|a| w.app.balance(a)).sum::<i128>() + w.app.balance(&w.admin);
        assert_eq!(owed, kept);
        assert_eq!(w.token.balance(&w.app.address), owed);
    }
}

#[test]
fn a_remix_pays_its_whole_line() {
    let w = world();
    let (first, g1) = w.line(2_000, Origin::Original);
    let (second, g2) = w.line(5_000, Origin::RemixOf(Parent { game: g1, bps: 2_000 }));
    let (third, g3) = w.line(1_000, Origin::RemixOf(Parent { game: g2, bps: 5_000 }));
    let p = w.player();
    w.wait(600);
    w.app.log_play(&p, &g3, &600);
    w.app.settle(&p);
    // 95 cents: half goes up to the second game, which sends a fifth of that on to the first
    assert_eq!(w.app.balance(&third), 4750000);
    assert_eq!(w.app.balance(&second), 3800000);
    assert_eq!(w.app.balance(&first), 950000);
    let fourth = Origin::RemixOf(Parent { game: g3, bps: 1_000 });
    assert_eq!(w.app.try_publish(&third, &w.app.game(&g3).listing, &fourth), Err(Ok(Error::LineTooLong)));
}

#[test]
fn neither_side_can_change_a_royalty_afterwards() {
    let w = world();
    let (original, g1) = w.line(1_500, Origin::Original);
    let deal = Parent { game: g1, bps: 1_500 };
    let (remixer, g2) = w.line(0, Origin::RemixOf(deal.clone()));
    // the original asks for more, and even closes its doors; the remixer edits everything it can
    let l1 = w.app.game(&g1).listing;
    w.app.update(&g1, &Listing { royalty_bps: 5_000, ..l1.clone() }, &true);
    let again = w.app.try_publish(&remixer, &w.app.game(&g2).listing, &Origin::RemixOf(deal.clone()));
    assert_eq!(again, Err(Ok(Error::TermsChanged)));
    w.app.update(&g1, &Listing { royalty_bps: 0, ..l1 }, &false);
    w.app.update(&g2, &w.listing(vec![&w.env, Split { to: remixer.clone(), bps: BPS }]), &true);
    assert_eq!(w.app.game(&g2).origin, Origin::RemixOf(deal.clone()));
    let refused = w.app.try_publish(&remixer, &w.app.game(&g2).listing, &Origin::RemixOf(deal));
    assert_eq!(refused, Err(Ok(Error::NotOpenToRemix)));
    let p = w.player();
    w.wait(600);
    w.app.log_play(&p, &g2, &600);
    w.app.settle(&p);
    assert_eq!(w.app.balance(&original), 1425000);
    assert_eq!(w.app.balance(&remixer), 8075000);
}

/// The largest pass the rules allow must still fit in one transaction, or its money would be stuck.
#[test]
fn the_largest_pass_can_be_settled() {
    let w = world();
    let team = || {
        let people = [0; 4].map(|_| w.person(0));
        let splits = people.clone().map(|to| Split { to, bps: BPS / 4 });
        (people[0].clone(), Listing { royalty_bps: 5_000, ..w.listing(Vec::from_array(&w.env, splits)) })
    };
    let p = w.player();
    w.wait(100);
    for _ in 0..MAX_GAMES_PER_PASS {
        let (mut origin, mut last) = (Origin::Original, 0);
        for _ in 0..MAX_LINE {
            let (owner, listing) = team();
            last = w.app.publish(&owner, &listing, &origin);
            origin = Origin::RemixOf(Parent { game: last, bps: 5_000 });
        }
        w.app.log_play(&p, &last, &3);
    }
    let (_, one_more) = w.solo();
    assert_eq!(w.app.try_log_play(&p, &one_more, &3), Err(Ok(Error::TooManyGames)));
    w.app.settle(&p);
    let used = w.env.cost_estimate().resources();
    // Testnet allows 200 writes, 400 entries, 132,096 bytes and 400 million instructions
    assert!(used.write_entries < 150, "{}", used.write_entries);
    assert!(used.instructions < 200_000_000, "{}", used.instructions);
}
