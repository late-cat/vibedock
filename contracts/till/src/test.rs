extern crate std;

use super::*;
use vibedock::{Config, Listing, Origin, VibeDock, VibeDockClient, Split};
use soroban_sdk::testutils::{Address as _, Ledger};
use soroban_sdk::{vec, String};

pub const PRICE: i128 = 5_0000000;
pub const RATE: i128 = 4;

pub struct World {
    pub env: Env,
    pub till: TillClient<'static>,
    pub app: VibeDockClient<'static>,
    pub dollar: TokenClient<'static>,
    pub xlm: TokenClient<'static>,
    pub admin: Address,
}

pub fn world() -> World {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_800_000_000);
    let admin = Address::generate(&env);
    let asset = || env.register_stellar_asset_contract_v2(admin.clone()).address();
    let (dollar, xlm) = (asset(), asset());
    let id = Address::generate(&env);
    let config = Config { admin: admin.clone(), token: dollar.clone(), price: PRICE, per_minute: 1000000, fee_bps: 500, cashier: Some(id.clone()) };
    let app = env.register(VibeDock, (config,));
    let terms = Terms { app: app.clone(), dollar: dollar.clone(), xlm: xlm.clone(), price: PRICE, xlm_per_dollar: RATE };
    env.register_at(&id, Till, (terms,));
    StellarAssetClient::new(&env, &dollar).set_admin(&id);
    World {
        till: TillClient::new(&env, &id),
        app: VibeDockClient::new(&env, &app),
        dollar: TokenClient::new(&env, &dollar),
        xlm: TokenClient::new(&env, &xlm),
        admin,
        env,
    }
}

impl World {
    pub fn person(&self, xlm: i128) -> Address {
        let a = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.xlm.address).mint(&a, &xlm);
        a
    }
}

impl World {
    pub fn listing(&self, maker: &Address) -> Listing {
        let text = |s| String::from_str(&self.env, s);
        Listing {
            title: text("A game"),
            url: text("https://example.com/"),
            about: text(""),
            cover: text(""),
            source: text(""),
            splits: vec![&self.env, Split { to: maker.clone(), bps: 10_000 }],
            royalty_bps: 0,
        }
    }
    fn game(&self, maker: &Address) -> u32 {
        self.app.publish(maker, &self.listing(maker), &Origin::Original)
    }
    pub fn wait(&self, s: u64) {
        let now = self.env.ledger().timestamp();
        self.env.ledger().set_timestamp(now + s);
    }
    pub fn nothing_is_left_over(&self) {
        assert_eq!((self.xlm.balance(&self.till.address), self.dollar.balance(&self.app.address)), (0, 0));
        assert_eq!(self.dollar.balance(&self.till.address), 0);
    }
}

#[test]
fn xlm_goes_in_from_the_player_and_out_to_the_maker_and_the_rest_back() {
    let w = world();
    let (wallet, browser, maker) = (w.person(100_0000000), w.person(0), w.person(0));
    let game = w.game(&maker);

    w.till.buy_pass(&wallet, &browser);
    // both had to agree, and nobody else was asked
    for who in [&wallet, &browser] {
        assert!(w.env.auths().iter().any(|(a, _)| a == who));
    }
    assert!(w.env.auths().iter().all(|(a, _)| *a == wallet || *a == browser));
    assert_eq!(w.app.pass(&browser).unwrap().payer, wallet);
    assert_eq!((w.xlm.balance(&wallet), w.dollar.balance(&wallet)), (80_0000000, 0));

    w.wait(600);
    w.app.log_play(&browser, &game, &600);
    // ten minutes are $1, or 4 XLM. The other 16 go to the wallet, which is not asked for anything
    assert_eq!(w.till.finish(&browser), 16_0000000);
    assert!(w.env.auths().iter().all(|(a, _)| *a == browser));
    assert_eq!((w.xlm.balance(&wallet), w.xlm.balance(&browser)), (96_0000000, 0));
    assert_eq!(w.till.cash_out(&maker), 3_8000000);
    assert_eq!(w.till.cash_out(&w.admin), 2000000);
    assert_eq!((w.xlm.balance(&maker), w.xlm.balance(&w.admin)), (3_8000000, 2000000));
    w.nothing_is_left_over();
    assert!(w.till.try_cash_out(&maker).is_err());
    assert!(w.till.try_finish(&browser).is_err());
}

#[test]
fn an_unplayed_pass_gives_every_xlm_back() {
    let w = world();
    let (wallet, browser) = (w.person(20_0000000), w.person(0));
    w.till.buy_pass(&wallet, &browser);
    assert_eq!(w.till.finish(&browser), 20_0000000);
    assert_eq!(w.xlm.balance(&wallet), 20_0000000);
    w.nothing_is_left_over();
}

/// Settling around the till would hand it dollars without telling it whose they are.
#[test]
fn a_pass_is_finished_only_through_the_till_and_by_its_player_until_it_is_old() {
    let w = world();
    let (wallet, browser, maker) = (w.person(20_0000000), w.person(0), w.person(0));
    let game = w.game(&maker);
    w.till.buy_pass(&wallet, &browser);
    w.wait(60);
    w.app.log_play(&browser, &game, &60);
    w.env.set_auths(&[]);
    assert!(w.app.try_settle(&browser).is_err());
    assert!(w.till.try_finish(&browser).is_err());
    assert!(w.till.try_finish_old(&browser).is_err());
    w.wait(vibedock::PASS_SECONDS);
    assert!(w.app.try_settle(&browser).is_err());
    assert_eq!(w.till.finish_old(&browser), 19_6000000);
    assert_eq!((w.xlm.balance(&wallet), w.app.balance(&maker)), (19_6000000, 950000));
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
