#![no_std]
//! Playsplit: a player's pass pays only the games that player actually played.
//!
//! 1. A pass is bought with a token held by this contract.
//! 2. At the end of a session the player signs how long they played (`log_play`).
//! 3. `settle` splits that one pass between those games by playtime, after the platform fee.
//! 4. Creators withdraw what they earned.
//!
//! What the contract guarantees: a pass pays out once, never more than was paid for it, and the logged playtime can
//! never exceed the time that has passed since the pass was opened. What it cannot know is whether somebody was really
//! playing. Lying about it only moves the liar's own money, minus the fee.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token, Address, Env,
    Map, String, Vec,
};

#[cfg(test)]
mod test;

const BPS: u32 = 10_000;
const MAX_FEE_BPS: u32 = 2_000;
const MAX_SPLITS: u32 = 4;
const MAX_GAMES_PER_PASS: u32 = 12;
const MAX_TITLE: u32 = 64;
const MAX_URL: u32 = 256;
const MAX_ABOUT: u32 = 280;
/// After this long anyone may settle a pass, so creators are paid even if the player never comes back.
pub const PASS_SECONDS: u64 = 30 * 24 * 60 * 60;
const TTL_LOW: u32 = 500_000;
const TTL_HIGH: u32 = 1_500_000;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    BadConfig = 1,
    BadText = 2,
    BadSplits = 3,
    NoSuchGame = 4,
    GameClosed = 5,
    PassAlreadyOpen = 6,
    NoOpenPass = 7,
    BadPlaytime = 8,
    MoreThanElapsed = 9,
    TooManyGames = 10,
    NothingToWithdraw = 11,
}

/// One person's share of a game's earnings, in hundredths of a percent.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Split {
    pub to: Address,
    pub bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Game {
    pub owner: Address,
    pub title: String,
    pub url: String,
    /// A short description, and the address of the cover picture.
    pub about: String,
    pub cover: String,
    pub splits: Vec<Split>,
    /// Set by the owner. A closed game takes no new playtime; time already logged is still paid.
    pub open: bool,
    /// Set by the admin. Only a hint to front ends: it never touches earnings.
    pub hidden: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Pass {
    pub payer: Address,
    pub paid: i128,
    pub fee_bps: u32,
    pub opened_at: u64,
    pub seconds: u64,
    pub plays: Map<u32, u64>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub admin: Address,
    pub token: Address,
    pub price: i128,
    pub fee_bps: u32,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Config,
    GameCount,
    Game(u32),
    Pass(Address),
    Balance(Address),
}

#[contractevent]
pub struct GamePublished {
    #[topic]
    pub game: u32,
    #[topic]
    pub owner: Address,
}

#[contractevent]
pub struct PassOpened {
    #[topic]
    pub player: Address,
    pub payer: Address,
    pub paid: i128,
}

#[contractevent]
pub struct Played {
    #[topic]
    pub player: Address,
    #[topic]
    pub game: u32,
    pub seconds: u64,
}

/// One per game in a settled pass: what that player's pass paid that game.
#[contractevent]
pub struct GamePaid {
    #[topic]
    pub player: Address,
    #[topic]
    pub game: u32,
    pub seconds: u64,
    pub amount: i128,
}

#[contractevent]
pub struct Settled {
    #[topic]
    pub player: Address,
    pub to_games: i128,
    pub fee: i128,
    pub refund: i128,
}

#[contractevent]
pub struct Withdrawn {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contract]
pub struct Playsplit;

#[contractimpl]
impl Playsplit {
    pub fn __constructor(env: Env, admin: Address, token: Address, price: i128, fee_bps: u32) {
        if price <= 0 || fee_bps > MAX_FEE_BPS {
            panic_with_error!(&env, Error::BadConfig);
        }
        env.storage().instance().set(&Key::Config, &Config { admin, token, price, fee_bps });
        env.storage().instance().set(&Key::GameCount, &0u32);
    }

    // ---- creators

    /// List a game. Anyone may; no approval is needed.
    pub fn publish(
        env: Env,
        owner: Address,
        title: String,
        url: String,
        about: String,
        cover: String,
        splits: Vec<Split>,
    ) -> Result<u32, Error> {
        owner.require_auth();
        check_text(&title, &url, &about, &cover)?;
        check_splits(&splits)?;
        let id: u32 = env.storage().instance().get(&Key::GameCount).unwrap_or(0) + 1;
        env.storage().instance().set(&Key::GameCount, &id);
        bump_instance(&env);
        let game = Game { owner: owner.clone(), title, url, about, cover, splits, open: true, hidden: false };
        put(&env, &Key::Game(id), &game);
        GamePublished { game: id, owner }.publish(&env);
        Ok(id)
    }

    /// Change a listing. Only its owner may.
    pub fn update(
        env: Env,
        game: u32,
        title: String,
        url: String,
        about: String,
        cover: String,
        splits: Vec<Split>,
        open: bool,
    ) -> Result<(), Error> {
        let mut g = load_game(&env, game)?;
        g.owner.require_auth();
        check_text(&title, &url, &about, &cover)?;
        check_splits(&splits)?;
        g.title = title;
        g.url = url;
        g.about = about;
        g.cover = cover;
        g.splits = splits;
        g.open = open;
        put(&env, &Key::Game(game), &g);
        Ok(())
    }

    pub fn withdraw(env: Env, to: Address) -> Result<i128, Error> {
        to.require_auth();
        let key = Key::Balance(to.clone());
        let amount: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        if amount <= 0 {
            return Err(Error::NothingToWithdraw);
        }
        env.storage().persistent().remove(&key);
        pay(&env, &to, amount);
        Withdrawn { to, amount }.publish(&env);
        Ok(amount)
    }

    // ---- players

    /// Open a pass for `player`, paid by `payer` (the player, or somebody giving it to them).
    pub fn open_pass(env: Env, payer: Address, player: Address) -> Result<(), Error> {
        payer.require_auth();
        if payer != player {
            // nobody can be given a pass, and so be kept from buying their own, without agreeing to it
            player.require_auth();
        }
        let key = Key::Pass(player.clone());
        if env.storage().persistent().has(&key) {
            return Err(Error::PassAlreadyOpen);
        }
        bump_instance(&env);
        let c = config(&env);
        // kept as it was deployed: without the borrow the build no longer matches the contract on testnet
        #[allow(clippy::needless_borrows_for_generic_args)]
        token::Client::new(&env, &c.token).transfer(&payer, &env.current_contract_address(), &c.price);
        let pass = Pass {
            payer: payer.clone(),
            paid: c.price,
            fee_bps: c.fee_bps,
            opened_at: env.ledger().timestamp(),
            seconds: 0,
            plays: Map::new(&env),
        };
        put(&env, &key, &pass);
        PassOpened { player, payer, paid: c.price }.publish(&env);
        Ok(())
    }

    /// Add a finished session to the player's pass. The player signs the game and the number of seconds.
    pub fn log_play(env: Env, player: Address, game: u32, seconds: u64) -> Result<(), Error> {
        player.require_auth();
        if seconds == 0 {
            return Err(Error::BadPlaytime);
        }
        let key = Key::Pass(player.clone());
        let mut pass: Pass = env.storage().persistent().get(&key).ok_or(Error::NoOpenPass)?;
        if !load_game(&env, game)?.open {
            return Err(Error::GameClosed);
        }
        let total = pass.seconds.checked_add(seconds).ok_or(Error::BadPlaytime)?;
        if total > env.ledger().timestamp().saturating_sub(pass.opened_at) {
            return Err(Error::MoreThanElapsed);
        }
        if !pass.plays.contains_key(game) && pass.plays.len() >= MAX_GAMES_PER_PASS {
            return Err(Error::TooManyGames);
        }
        pass.seconds = total;
        pass.plays.set(game, pass.plays.get(game).unwrap_or(0) + seconds);
        put(&env, &key, &pass);
        Played { player, game, seconds }.publish(&env);
        Ok(())
    }

    /// Close a pass and split it between the games played. The player may do it at any time; after `PASS_SECONDS`
    /// anyone may. A pass with no playtime goes back, whole, to whoever paid for it.
    pub fn settle(env: Env, player: Address) -> Result<(), Error> {
        let key = Key::Pass(player.clone());
        let pass: Pass = env.storage().persistent().get(&key).ok_or(Error::NoOpenPass)?;
        if env.ledger().timestamp() < pass.opened_at + PASS_SECONDS {
            player.require_auth();
        }
        // the pass is gone before any money moves, so it can never pay twice
        env.storage().persistent().remove(&key);

        if pass.seconds == 0 {
            pay(&env, &pass.payer, pass.paid);
            Settled { player, to_games: 0, fee: 0, refund: pass.paid }.publish(&env);
            return Ok(());
        }

        let fee = pass.paid * pass.fee_bps as i128 / BPS as i128;
        let pool = pass.paid - fee;
        let mut left = pool;
        let last = pass.plays.len() - 1;
        for (i, (id, seconds)) in pass.plays.iter().enumerate() {
            // the last game takes what rounding left over, so the parts always add up to the pool
            let amount = if i as u32 == last { left } else { pool * seconds as i128 / pass.seconds as i128 };
            left -= amount;
            credit_game(&env, &load_game(&env, id)?, amount);
            GamePaid { player: player.clone(), game: id, seconds, amount }.publish(&env);
        }
        credit(&env, &config(&env).admin, fee);
        Settled { player, to_games: pool, fee, refund: 0 }.publish(&env);
        Ok(())
    }

    // ---- platform

    /// Hide a listing from the home page, or show it again. Its earnings are not affected.
    pub fn set_hidden(env: Env, game: u32, hidden: bool) -> Result<(), Error> {
        config(&env).admin.require_auth();
        let mut g = load_game(&env, game)?;
        g.hidden = hidden;
        put(&env, &Key::Game(game), &g);
        Ok(())
    }

    // ---- views

    pub fn config(env: Env) -> Config {
        config(&env)
    }

    pub fn game_count(env: Env) -> u32 {
        env.storage().instance().get(&Key::GameCount).unwrap_or(0)
    }

    pub fn game(env: Env, id: u32) -> Result<Game, Error> {
        env.storage().persistent().get(&Key::Game(id)).ok_or(Error::NoSuchGame)
    }

    pub fn pass(env: Env, player: Address) -> Option<Pass> {
        env.storage().persistent().get(&Key::Pass(player))
    }

    pub fn balance(env: Env, of: Address) -> i128 {
        env.storage().persistent().get(&Key::Balance(of)).unwrap_or(0)
    }
}

fn config(env: &Env) -> Config {
    env.storage().instance().get(&Key::Config).unwrap()
}

fn load_game(env: &Env, id: u32) -> Result<Game, Error> {
    env.storage().persistent().get(&Key::Game(id)).ok_or(Error::NoSuchGame)
}

fn put<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    env.storage().persistent().set(key, value);
    env.storage().persistent().extend_ttl(key, TTL_LOW, TTL_HIGH);
}

fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(TTL_LOW, TTL_HIGH);
}

fn pay(env: &Env, to: &Address, amount: i128) {
    token::Client::new(env, &config(env).token).transfer(&env.current_contract_address(), to, &amount);
}

fn credit(env: &Env, to: &Address, amount: i128) {
    if amount > 0 {
        let key = Key::Balance(to.clone());
        let now: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        put(env, &key, &(now + amount));
    }
}

fn credit_game(env: &Env, game: &Game, amount: i128) {
    let mut left = amount;
    let last = game.splits.len() - 1;
    for (i, s) in game.splits.iter().enumerate() {
        let part = if i as u32 == last { left } else { amount * s.bps as i128 / BPS as i128 };
        left -= part;
        credit(env, &s.to, part);
    }
}

fn check_text(title: &String, url: &String, about: &String, cover: &String) -> Result<(), Error> {
    let needed = |s: &String, max: u32| !s.is_empty() && s.len() <= max;
    if needed(title, MAX_TITLE) && needed(url, MAX_URL) && about.len() <= MAX_ABOUT && cover.len() <= MAX_URL {
        Ok(())
    } else {
        Err(Error::BadText)
    }
}

fn check_splits(splits: &Vec<Split>) -> Result<(), Error> {
    if splits.is_empty() || splits.len() > MAX_SPLITS {
        return Err(Error::BadSplits);
    }
    let mut sum: u32 = 0;
    for s in splits.iter() {
        if s.bps == 0 || s.bps > BPS {
            return Err(Error::BadSplits);
        }
        sum += s.bps;
    }
    if sum == BPS { Ok(()) } else { Err(Error::BadSplits) }
}
