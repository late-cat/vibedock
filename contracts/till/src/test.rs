extern crate std;

use super::*;
use playsplit::{Listing, Origin, Playsplit, PlaysplitClient, Split};
use soroban_sdk::testutils::{Address as _, Ledger};
use soroban_sdk::{vec, String};

const PRICE: i128 = 5_0000000;
const RATE: i128 = 4;

struct World {
    env: Env,
    till: TillClient<'static>,
    app: PlaysplitClient<'static>,
    dollar: TokenClient<'static>,
    xlm: TokenClient<'static>,
    admin: Address,
}

fn world() -> World {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_800_000_000);
    let admin = Address::generate(&env);
    let asset = || env.register_stellar_asset_contract_v2(admin.clone()).address();
    let (dollar, xlm) = (asset(), asset());
    let app = env.register(Playsplit, (admin.clone(), dollar.clone(), PRICE, 500u32));
    let terms = Terms { app: app.clone(), dollar: dollar.clone(), xlm: xlm.clone(), price: PRICE, xlm_per_dollar: RATE };
    let id = env.register(Till, (terms,));
    StellarAssetClient::new(&env, &dollar).set_admin(&id);
    World {
        till: TillClient::new(&env, &id),
        app: PlaysplitClient::new(&env, &app),
        dollar: TokenClient::new(&env, &dollar),
        xlm: TokenClient::new(&env, &xlm),
        admin,
        env,
    }
}

impl World {
    fn person(&self, xlm: i128) -> Address {
        let a = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.xlm.address).mint(&a, &xlm);
        a
    }
}

#[test]
fn xlm_goes_in_from_the_player_and_out_to_the_maker() {
    let w = world();
    let (wallet, browser, maker) = (w.person(100_0000000), w.person(0), w.person(0));
    let text = |s| String::from_str(&w.env, s);
    let listing = Listing {
        title: text("A game"),
        url: text("https://example.com/"),
        about: text(""),
        cover: text(""),
        source: text(""),
        splits: vec![&w.env, Split { to: maker.clone(), bps: 10_000 }],
        royalty_bps: 0,
    };
    let game = w.app.publish(&maker, &listing, &Origin::Original);

    w.till.buy_pass(&wallet, &browser);
    // both had to agree, and nobody else was asked
    for who in [&wallet, &browser] {
        assert!(w.env.auths().iter().any(|(a, _)| a == who));
    }
    assert!(w.env.auths().iter().all(|(a, _)| *a == wallet || *a == browser));
    assert_eq!(w.app.pass(&browser).unwrap().payer, wallet);
    assert_eq!((w.xlm.balance(&wallet), w.dollar.balance(&wallet)), (80_0000000, 0));

    w.env.ledger().set_timestamp(1_800_000_060);
    w.app.log_play(&browser, &game, &60);
    w.app.settle(&browser);
    assert_eq!(w.till.cash_out(&maker), 19_0000000);
    assert_eq!(w.till.cash_out(&w.admin), 1_0000000);
    assert_eq!((w.xlm.balance(&maker), w.xlm.balance(&w.admin)), (19_0000000, 1_0000000));
    // nothing is left over anywhere
    assert_eq!((w.xlm.balance(&w.till.address), w.dollar.balance(&w.app.address)), (0, 0));
    assert!(w.till.try_cash_out(&maker).is_err());
}

#[test]
fn a_pass_needs_enough_xlm() {
    let w = world();
    let poor = w.person(PRICE * RATE - 1);
    assert!(w.till.try_buy_pass(&poor, &poor).is_err());
    assert!(w.app.pass(&poor).is_none());
    assert_eq!(w.xlm.balance(&poor), PRICE * RATE - 1);
}

#[test]
fn nobody_cashes_out_for_somebody_else() {
    let w = world();
    let maker = w.person(0);
    w.env.set_auths(&[]);
    assert!(w.till.try_cash_out(&maker).is_err());
    assert!(w.till.try_buy_pass(&maker, &maker).is_err());
}
