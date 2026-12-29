#![no_std]
//! Testnet only. Gives a player test dollars and opens a pass, in one transaction they sign once.
//! This contract is the admin of the test dollar, so no server and no secret key is needed to hand it out.

use soroban_sdk::{
    contract, contractclient, contracterror, contractimpl, contracttype, token::StellarAssetClient, Address, Env,
};

#[cfg(test)]
mod test;

/// The same payer can start again after this long.
pub const WAIT_SECONDS: u64 = 60;

#[contractclient(name = "AppClient")]
pub trait App {
    fn open_pass(env: Env, payer: Address, player: Address);
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    TooSoon = 1,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    App,
    Token,
    Amount,
    Last(Address),
}

#[contract]
pub struct Starter;

#[contractimpl]
impl Starter {
    /// `amount` is the price of one pass.
    pub fn __constructor(env: Env, app: Address, token: Address, amount: i128) {
        let s = env.storage().instance();
        s.set(&Key::App, &app);
        s.set(&Key::Token, &token);
        s.set(&Key::Amount, &amount);
    }

    /// `payer` gets the price of one pass in test dollars and buys the pass with it. `player` is the key that signs
    /// playtime: the payer itself, or a key kept in the player's browser so that a wallet need not be asked during play.
    pub fn start(env: Env, payer: Address, player: Address) -> Result<(), Error> {
        payer.require_auth();
        if payer != player {
            player.require_auth(); // asked here as well as in `open_pass`, so that one signature covers both
        }
        let now = env.ledger().timestamp();
        let last = Key::Last(payer.clone());
        if let Some(t) = env.storage().temporary().get::<_, u64>(&last) {
            if now < t + WAIT_SECONDS {
                return Err(Error::TooSoon);
            }
        }
        env.storage().temporary().set(&last, &now);

        let s = env.storage().instance();
        s.extend_ttl(500_000, 1_500_000);
        let (app, token, amount): (Address, Address, i128) =
            (s.get(&Key::App).unwrap(), s.get(&Key::Token).unwrap(), s.get(&Key::Amount).unwrap());
        let money = StellarAssetClient::new(&env, &token);
        money.trust(&payer); // does nothing if the payer can already hold the test dollar
        money.mint(&payer, &amount);
        AppClient::new(&env, &app).open_pass(&payer, &player);
        Ok(())
    }
}
