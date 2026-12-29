extern crate std;

use super::*;
use playsplit::{Playsplit, PlaysplitClient};
use soroban_sdk::testutils::{Address as _, Ledger};

const PRICE: i128 = 5_0000000;

fn setup(env: &Env) -> (StarterClient<'static>, PlaysplitClient<'static>, Address) {
    env.mock_all_auths();
    env.ledger().set_timestamp(1_800_000_000);
    let admin = Address::generate(env);
    let token = env.register_stellar_asset_contract_v2(admin.clone()).address();
    let app = env.register(Playsplit, (admin, token.clone(), PRICE, 500u32));
    let id = env.register(Starter, (app.clone(), token.clone(), PRICE));
    StellarAssetClient::new(env, &token).set_admin(&id);
    (StarterClient::new(env, &id), PlaysplitClient::new(env, &app), token)
}

#[test]
fn one_signature_opens_a_free_pass() {
    let env = Env::default();
    let (starter, app, _) = setup(&env);
    let player = Address::generate(&env);
    starter.start(&player, &player);
    // the only signature asked for is the player's
    assert!(env.auths().iter().all(|(who, _)| *who == player));
    assert_eq!(app.pass(&player).unwrap().paid, PRICE);
    assert_eq!(starter.try_start(&player, &player), Err(Ok(Error::TooSoon)));
}

#[test]
fn a_wallet_pays_while_another_key_plays_and_gets_an_unplayed_pass_back() {
    let env = Env::default();
    let (starter, app, token) = setup(&env);
    let (wallet, browser) = (Address::generate(&env), Address::generate(&env));
    starter.start(&wallet, &browser);
    // both had to agree
    for who in [&wallet, &browser] {
        assert!(env.auths().iter().any(|(a, _)| a == who));
    }
    assert!(app.pass(&wallet).is_none());
    assert_eq!(app.pass(&browser).unwrap().payer, wallet);
    app.settle(&browser);
    let money = soroban_sdk::token::Client::new(&env, &token);
    assert_eq!((money.balance(&wallet) + app.balance(&wallet), money.balance(&browser)), (PRICE, 0));
}
