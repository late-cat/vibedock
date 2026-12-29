# Playsplit

**A home for web games where your pass pays the games you actually play.**

A player opens one $5 pass and plays anything on the site. When they are done, the money is split between the games by the
time spent in each, and each game's share is split again between the people who made it. Stellar does the splitting, in one
transaction the player can check.

Anyone can publish. A game is a link: host it anywhere, list it here, and it earns from the next pass that plays it. No
approval, no minimum payout, no ads.

Runs on Stellar **testnet**. The dollars are test dollars with no value.

## Who it is for

Making a web game now takes days. Getting paid for one still means ads, a store, or a publisher. Playsplit is for the small
teams and solo makers in that gap, including people whose coding agent wrote the game: the agent can also prepare the
listing, by reading [`agent.md`](site/public/agent.md).

## Run it

You need Node 22.12 or newer. The site talks to the contracts already on testnet, so there is nothing to set up.

```sh
cd site && npm install && npm run dev
```

Open http://127.0.0.1:5199 and press **Play with a free pass**. The browser makes its own testnet account, so you need no
wallet and no test funds. To use your own, press **Connect wallet**: Freighter, xBull and Albedo work, set to Test Net.

| Check | Command |
| --- | --- |
| Contracts (needs Rust) | `cargo test` |
| Site | `cd site && npm test` |
| Real passes and payments on testnet, about 80 seconds | `cd site && npm run test:chain` |

## How it works

```
player ── pass ($5) ──▶ playsplit contract ──▶ game A, 75% of the time ──▶ maker 70%, artist 20%, sound 10%
                              ▲               └▶ game B, 25% of the time ──▶ maker 100%
        playtime, signed by the player
```

1. **Open.** The pass price is held by the contract, not by us.
2. **Play.** The site counts seconds while the game says it is being played, and the player signs them onto the pass.
   The contract refuses more seconds than have really passed since the pass was opened.
3. **Settle.** The contract takes a 5% fee and credits every maker. A pass settles once. If the player disappears, anyone
   can settle it after 30 days. A pass with no playtime goes back to whoever paid for it.
   Every split is a contract event, and the home page reads those events every few seconds.
4. **Withdraw.** Makers take their earnings out whenever they like.

**With a wallet connected**, the wallet pays for the pass, owns the games you publish and receives what they earn. It is asked
once when a pass opens. A key kept in the browser signs the playtime, so no wallet window ever interrupts a game. That key
can only spend the pass it was given.

| Part | What it is |
| --- | --- |
| [`contracts/playsplit`](contracts/playsplit/src/lib.rs) | Listings, passes, playtime, the split and withdrawals |
| [`contracts/starter`](contracts/starter/src/lib.rs) | Testnet only: gives a player $5 of test dollars and opens a pass by calling the first contract, in one transaction |
| [`site`](site) | The website. It has no server: it reads and writes Stellar from the browser |
| [`site/public/kit.js`](site/public/kit.js) | One small file a game adds so that menus and loading screens do not count as play |

### On testnet

| | |
| --- | --- |
| Playsplit | [`CDJ44GVK…XIGC2SX`](https://stellar.expert/explorer/testnet/contract/CDJ44GVK5KJPKGLLTF435OUH7LRWUVSCPHBOOCWAMSSUBLQZPXIGC2SX) |
| Starter | [`CANQSLQX…N77LUNVS`](https://stellar.expert/explorer/testnet/contract/CANQSLQXUCK556PAVI6O6AWJQUSGQZORPNPHAPNUSI4RXQSJN77LUNVS) |
| A pass split between two games | [`05da5e90…`](https://stellar.expert/explorer/testnet/tx/05da5e906fbb718bd28963ddff4d5672c12726a86c84bf8683ec24c083016011) |
| A pass paid by a wallet, played by another key | [`595d4a3d…`](https://stellar.expert/explorer/testnet/tx/595d4a3d0e41482eaa4006591cdc905473da2e774d847cba836d2adaed2ee1d6) |

To deploy your own: `scripts/deploy.sh`, then `scripts/seed.sh`, then `site/scripts/bindings.sh`.

## What it does not do yet

- **Playtime is not proof of a human.** The site measures it and the player signs it. A player who cheats can only
  redirect their own $5, never anyone else's, and a maker who plays their own game loses the fee. That stops being enough if
  passes are ever given away for real money, so the free pass exists on testnet only.
- **Without a wallet, the account is a key in the browser.** That is fine for test money and wrong for real money.
- **The contracts have not been audited.**
- A game without the kit is counted while its window has focus, which is less exact.

## What was made for this hackathon

Everything in this repository. The three launch games, [Skywake](https://skywake.pages.dev),
[Jungle Sniper](https://jungle-sniper.pages.dev) and [Emberwing](https://emberwing-9pe.pages.dev), are earlier work by the same
author and live in their own repositories. Only their Playsplit kit hook is new.

## Licence

[MIT](LICENSE), by Bapi Mondal. Other people's work used here is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
