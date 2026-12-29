#![no_std]
//! Testnet only. Where XLM becomes a pass, and what is left of it, and what makers earn, become XLM again.
//!
//! VibeDock counts in a dollar token. On mainnet that would be USDC. Testnet has no dollar everybody can get, so this
//! contract issues one, and only against XLM it holds, at a fixed rate. Every test dollar can always be paid out.

use soroban_sdk::{
    contract, contractclient, contractimpl, contracttype,
    token::{StellarAssetClient, TokenClient},
    Address, Env,
};

#[cfg(test)]
mod test;
#[cfg(test)]
mod random;

#[contractclient(name = "AppClient")]
pub trait App {
    fn open_pass(env: Env, payer: Address, player: Address);
    fn settle(env: Env, player: Address) -> Refund;
    fn withdraw(env: Env, of: Address, to: Address) -> i128;
}

/// As the app returns it.
#[contracttype]
#[derive(Clone)]
pub struct Refund {
    pub to: Address,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone)]
pub struct Terms {
    pub app: Address,
    /// The test dollar. This contract is its only issuer.
    pub dollar: Address,
    pub xlm: Address,
    /// What one pass holds, in dollars.
    pub price: i128,
    pub xlm_per_dollar: i128,
}

#[contracttype]
enum Key {
    Terms,
}

#[contract]
pub struct Till;

#[contractimpl]
impl Till {
    pub fn __constructor(env: Env, terms: Terms) {
        env.storage().instance().set(&Key::Terms, &terms);
    }

    pub fn terms(env: Env) -> Terms {
        env.storage().instance().get(&Key::Terms).unwrap()
    }

    /// `payer` pays XLM and gets an open pass for it. `player` is the key that signs playtime: the payer itself, or a
    /// key kept in the player's browser so that a wallet need not be asked during play.
    pub fn buy_pass(env: Env, payer: Address, player: Address) {
        payer.require_auth();
        if payer != player {
            player.require_auth(); // asked here as well as in `open_pass`, so that one signature covers both
        }
        env.storage().instance().extend_ttl(500_000, 1_500_000);
        let t = Self::terms(env.clone());
        TokenClient::new(&env, &t.xlm).transfer(&payer, env.current_contract_address(), &(t.price * t.xlm_per_dollar));
        let dollar = StellarAssetClient::new(&env, &t.dollar);
        dollar.trust(&payer); // does nothing if the payer can already hold the test dollar
        dollar.mint(&payer, &t.price);
        AppClient::new(&env, &t.app).open_pass(&payer, &player);
    }

    /// Close `player`'s pass. The games are paid for the minutes played, and the rest goes back, as XLM, to whoever paid.
    /// Returns the XLM given back.
    pub fn finish(env: Env, player: Address) -> i128 {
        player.require_auth(); // asked here as well as in `settle`, so that one signature covers both
        Self::finish_old(env, player)
    }

    /// The same without the player's signature, for a pass its player left behind. The app allows it after 30 days.
    pub fn finish_old(env: Env, player: Address) -> i128 {
        let t = Self::terms(env.clone());
        let refund = AppClient::new(&env, &t.app).settle(&player);
        Self::redeem(&env, &t, &refund.to, refund.amount)
    }

    /// Take out everything `of` has earned, as XLM. The dollars it was counted in are destroyed.
    pub fn cash_out(env: Env, of: Address) -> i128 {
        of.require_auth();
        let t = Self::terms(env.clone());
        let here = env.current_contract_address();
        let earned = AppClient::new(&env, &t.app).withdraw(&of, &here);
        Self::redeem(&env, &t, &of, earned)
    }

    /// Destroy dollars this contract was handed and pay out the XLM that stood behind them.
    fn redeem(env: &Env, t: &Terms, to: &Address, dollars: i128) -> i128 {
        let here = env.current_contract_address();
        let xlm = dollars * t.xlm_per_dollar;
        if dollars > 0 {
            TokenClient::new(env, &t.dollar).burn(&here, &dollars);
            TokenClient::new(env, &t.xlm).transfer(&here, to, &xlm);
        }
        xlm
    }
}
