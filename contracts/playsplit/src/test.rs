extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    vec,
};

const PRICE: i128 = 5_0000000;
const FEE_BPS: u32 = 500;
const START: u64 = 1_800_000_000;

struct World {
    env: Env,
    app: PlaysplitClient<'static>,
    token: TokenClient<'static>,
    admin: Address,
}

fn world() -> World {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(START);
    let admin = Address::generate(&env);
    let asset = env.register_stellar_asset_contract_v2(admin.clone()).address();
    let id = env.register(Playsplit, (admin.clone(), asset.clone(), PRICE, FEE_BPS));
    World { app: PlaysplitClient::new(&env, &id), token: TokenClient::new(&env, &asset), admin, env }
}

impl World {
    fn person(&self, money: i128) -> Address {
        let a = Address::generate(&self.env);
        if money > 0 {
            StellarAssetClient::new(&self.env, &self.token.address).mint(&a, &money);
        }
        a
    }
    fn publish(&self, owner: &Address, splits: Vec<Split>) -> u32 {
        let e = &self.env;
        self.app.publish(
            owner,
            &String::from_str(e, "A game"),
            &String::from_str(e, "https://example.com/"),
            &String::from_str(e, "What it is"),
            &String::from_str(e, "https://example.com/cover.jpg"),
            &splits,
        )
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
fn a_pass_is_split_by_playtime() {
    let w = world();
    let ((a, ga), (b, gb)) = (w.solo(), w.solo());
    let (c, _unplayed) = w.solo();
    let p = w.player();
    w.wait(100);
    w.app.log_play(&p, &ga, &60);
    w.app.log_play(&p, &gb, &40);
    w.app.settle(&p);
    assert_eq!(w.app.balance(&w.admin), 2500000);
    assert_eq!(w.app.balance(&a), 2_8500000);
    assert_eq!(w.app.balance(&b), 1_9000000);
    assert_eq!(w.app.balance(&c), 0);
    assert_eq!(w.app.withdraw(&a), 2_8500000);
    assert_eq!(w.token.balance(&a), 2_8500000);
    assert_eq!(w.app.try_withdraw(&a), Err(Ok(Error::NothingToWithdraw)));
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
    w.wait(10);
    w.app.log_play(&p, &g, &10);
    w.app.settle(&p);
    assert_eq!(w.app.balance(&dev), 3_3250000);
    assert_eq!(w.app.balance(&art), 9500000);
    assert_eq!(w.app.balance(&sound), 4750000);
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
    w.wait(1000);
    w.app.log_play(&cheat, &g, &1000);
    w.app.settle(&cheat);
    w.app.withdraw(&cheat);
    assert_eq!(w.token.balance(&cheat), PRICE - PRICE * FEE_BPS as i128 / BPS as i128);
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
    w.wait(50);
    w.app.log_play(&p, &g, &50);
    w.env.set_auths(&[]);
    assert!(w.app.try_settle(&p).is_err());
    assert!(w.app.pass(&p).is_some());
    w.wait(PASS_SECONDS);
    w.app.settle(&p);
    assert_eq!(w.app.balance(&o), 4_7500000);
}

#[test]
fn nobody_acts_for_somebody_else() {
    let w = world();
    let (o, g) = w.solo();
    let p = w.player();
    w.wait(50);
    w.env.set_auths(&[]);
    assert!(w.app.try_log_play(&p, &g, &10).is_err());
    assert!(w.app.try_withdraw(&o).is_err());
    assert!(w.app.try_set_hidden(&g, &true).is_err());
    assert_eq!(w.app.pass(&p).unwrap().seconds, 0);
}

#[test]
fn closing_or_hiding_a_game_never_takes_earned_money() {
    let w = world();
    let (o, g) = w.solo();
    let p = w.player();
    w.wait(20);
    w.app.log_play(&p, &g, &10);
    let old = w.app.game(&g);
    w.app.update(&g, &old.title, &old.url, &old.about, &old.cover, &old.splits, &false);
    w.app.set_hidden(&g, &true);
    assert_eq!(w.app.try_log_play(&p, &g, &5), Err(Ok(Error::GameClosed)));
    w.app.settle(&p);
    assert_eq!(w.app.balance(&o), 4_7500000);
}

#[test]
fn bad_listings_are_refused() {
    let w = world();
    let o = w.person(0);
    let e = &w.env;
    let (t, u, h) = (String::from_str(e, "T"), String::from_str(e, "https://x.y/"), String::from_str(e, ""));
    let s = |bps: u32| Split { to: o.clone(), bps };
    for bad in [vec![e], vec![e, s(9_999)], vec![e, s(BPS), s(1)], vec![e, s(0), s(BPS)], vec![e, s(u32::MAX), s(2)]] {
        assert_eq!(w.app.try_publish(&o, &t, &u, &h, &h, &bad), Err(Ok(Error::BadSplits)));
    }
    let good = vec![e, s(BPS)];
    assert_eq!(w.app.try_publish(&o, &String::from_str(e, ""), &u, &h, &h, &good), Err(Ok(Error::BadText)));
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
    let mut seed: u64 = 42;
    let mut next = |n: u64| {
        seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        (seed >> 33) % n
    };
    for round in 1..=25i128 {
        let p = w.player();
        w.wait(10_000);
        for _ in 0..(1 + next(6)) {
            w.app.log_play(&p, &games[next(5) as usize], &(1 + next(997)));
        }
        w.app.settle(&p);
        let owed: i128 = people.iter().map(|a| w.app.balance(a)).sum::<i128>() + w.app.balance(&w.admin);
        assert_eq!(owed, round * PRICE);
        assert_eq!(w.token.balance(&w.app.address), owed);
    }
}
