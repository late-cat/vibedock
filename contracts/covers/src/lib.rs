#![no_std]
//! Cover pictures, kept beside the listings, so that a maker can drop in a file and the site still needs no server.
//!
//! A picture is stored under the hash of its own bytes. Nobody owns one and nobody can change one: other bytes have
//! another name. Whoever stores it pays the network for the space.

use soroban_sdk::{contract, contracterror, contractimpl, Bytes, BytesN, Env};

#[cfg(test)]
mod test;

/// One ledger entry holds 64 KiB, and a transaction has to fit around it. The site sends about half of this.
pub const MAX_BYTES: u32 = 48 * 1024;
const DAY: u32 = 17_280; // ledgers

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    /// Only JPEG pictures, and not larger than `MAX_BYTES`.
    BadPicture = 1,
}

#[contract]
pub struct Covers;

#[contractimpl]
impl Covers {
    /// Store a picture and get its name. Storing the same one again only keeps it for longer.
    pub fn put(env: Env, picture: Bytes) -> Result<BytesN<32>, Error> {
        let jpeg = picture.get(0) == Some(0xff) && picture.get(1) == Some(0xd8);
        if !jpeg || picture.len() > MAX_BYTES {
            return Err(Error::BadPicture);
        }
        let name: BytesN<32> = env.crypto().sha256(&picture).into();
        let store = env.storage().persistent();
        if !store.has(&name) {
            store.set(&name, &picture);
        }
        store.extend_ttl(&name, 60 * DAY, 90 * DAY);
        Ok(name)
    }

    pub fn get(env: Env, name: BytesN<32>) -> Option<Bytes> {
        env.storage().persistent().get(&name)
    }
}
