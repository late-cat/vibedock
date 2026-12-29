#![no_std]
//! Playsplit: a player's pass pays only the games that player actually played.
//!
//! 1. A pass is bought with a token held by this contract.
//! 2. At the end of a session the player signs how long they played (`log_play`).
//! 3. `settle` splits that one pass between those games by playtime, after the platform fee.
//! 4. Creators withdraw what they earned.
//!
//! A game can be a remix of another. The original's owner sets the royalty; the remix accepts it when it is published, and
//! from then on every pass pays the original out of the remix's part. Neither side can change that afterwards. A remix
//! of a remix pays its parent, which pays its own parent out of that, so money flows up the whole line.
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
/// With `MAX_LINE` and `MAX_SPLITS`, keeps the largest possible settlement well inside one transaction.
const MAX_GAMES_PER_PASS: u32 = 8;
/// An original, its remix, and a remix of that.
const MAX_LINE: u32 = 3;
const MAX_ROYALTY_BPS: u32 = 5_000;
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
    BadRoyalty = 12,
    NotOpenToRemix = 13,
    TermsChanged = 14,
    LineTooLong = 15,
}

/// One person's share of a game's earnings, in hundredths of a percent.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Split {
    pub to: Address,
    pub bps: u32,
}

/// What an owner says about a game, and may change later.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Listing {
    pub title: String,
    pub url: String,
    /// A short description, and the address of the cover picture.
    pub about: String,
    pub cover: String,
    /// Where the game's code is, for people who want to remix it. May be empty.
    pub source: String,
    pub splits: Vec<Split>,
    /// The part of a remix's earnings asked for, for remixes published from now on. Zero: not open to remixes.
    pub royalty_bps: u32,
}

/// The game a remix came from and the part of its earnings it pays there. Fixed when the remix is published.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Parent {
    pub game: u32,
    pub bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Origin {
    Original,
    RemixOf(Parent),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Game {
    pub owner: Address,
    pub listing: Listing,
    pub origin: Origin,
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

/// The part of a remix's earnings that went up to the game it came from.
#[contractevent]
pub struct RoyaltyPaid {
    #[topic]
    pub to_game: u32,
    #[topic]
    pub from_game: u32,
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
    pub of: Address,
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

    /// List a game. Anyone may; no approval is needed. A remix names its original in `origin`, with the royalty its
    /// owner asks for right now. If that has changed in the meantime the listing is refused, never silently repriced.
    pub fn publish(env: Env, owner: Address, listing: Listing, origin: Origin) -> Result<u32, Error> {
        owner.require_auth();
        check_listing(&listing)?;
        if let Origin::RemixOf(parent) = &origin {
            check_terms(&env, parent)?;
        }
        let id: u32 = env.storage().instance().get(&Key::GameCount).unwrap_or(0) + 1;
        env.storage().instance().set(&Key::GameCount, &id);
        bump_instance(&env);
        put(&env, &Key::Game(id), &Game { owner: owner.clone(), listing, origin, open: true, hidden: false });
        GamePublished { game: id, owner }.publish(&env);
        Ok(id)
    }

    /// Change a listing. Only its owner may. Where the game came from is not part of it.
    pub fn update(env: Env, game: u32, listing: Listing, open: bool) -> Result<(), Error> {
        let mut g = load_game(&env, game)?;
        g.owner.require_auth();
        check_listing(&listing)?;
        g.listing = listing;
        g.open = open;
        put(&env, &Key::Game(game), &g);
        Ok(())
    }

    /// Take out everything `of` has earned. It goes to `to`: the maker's own account, or wherever they want it sent.
    pub fn withdraw(env: Env, of: Address, to: Address) -> Result<i128, Error> {
        of.require_auth();
        let key = Key::Balance(of.clone());
        let amount: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        if amount <= 0 {
            return Err(Error::NothingToWithdraw);
        }
        env.storage().persistent().remove(&key);
        pay(&env, &to, amount);
        Withdrawn { of, to, amount }.publish(&env);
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
        token::Client::new(&env, &c.token).transfer(&payer, env.current_contract_address(), &c.price);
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
        // a game that is played stays on the ledger, even if its owner never touches the listing again
        env.storage().persistent().extend_ttl(&Key::Game(game), TTL_LOW, TTL_HIGH);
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
            credit_game(&env, id, amount)?;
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
        load_game(&env, id)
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

/// Pay a game's part of a pass: the royalty goes up to its original, the rest to its own people.
fn credit_game(env: &Env, id: u32, amount: i128) -> Result<(), Error> {
    let (mut id, mut amount) = (id, amount);
    loop {
        let game = load_game(env, id)?;
        let Origin::RemixOf(parent) = game.origin else {
            credit_team(env, &game.listing.splits, amount);
            return Ok(());
        };
        let up = amount * parent.bps as i128 / BPS as i128;
        credit_team(env, &game.listing.splits, amount - up);
        RoyaltyPaid { to_game: parent.game, from_game: id, amount: up }.publish(env);
        (id, amount) = (parent.game, up);
    }
}

fn credit_team(env: &Env, splits: &Vec<Split>, amount: i128) {
    let mut left = amount;
    let last = splits.len() - 1;
    for (i, s) in splits.iter().enumerate() {
        let part = if i as u32 == last { left } else { amount * s.bps as i128 / BPS as i128 };
        left -= part;
        credit(env, &s.to, part);
    }
}

fn check_listing(l: &Listing) -> Result<(), Error> {
    let needed = |s: &String, max: u32| !s.is_empty() && s.len() <= max;
    let fits = needed(&l.title, MAX_TITLE)
        && needed(&l.url, MAX_URL)
        && l.about.len() <= MAX_ABOUT
        && l.cover.len() <= MAX_URL
        && l.source.len() <= MAX_URL;
    if !fits {
        return Err(Error::BadText);
    }
    if l.royalty_bps > MAX_ROYALTY_BPS {
        return Err(Error::BadRoyalty);
    }
    check_splits(&l.splits)
}

fn check_terms(env: &Env, terms: &Parent) -> Result<(), Error> {
    let mut game = load_game(env, terms.game)?;
    if game.listing.royalty_bps == 0 {
        return Err(Error::NotOpenToRemix);
    }
    if game.listing.royalty_bps != terms.bps {
        return Err(Error::TermsChanged);
    }
    let mut line = 2; // the parent and the new game
    while let Origin::RemixOf(parent) = game.origin {
        line += 1;
        if line > MAX_LINE {
            return Err(Error::LineTooLong);
        }
        game = load_game(env, parent.game)?;
    }
    Ok(())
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
