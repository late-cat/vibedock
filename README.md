<div align="center">

<img src="site/public/icon.svg" width="88" alt="" />

# Playsplit

**Your AI built the game. Now it can get paid.**

A home for web games where one player pass pays the games they actually play, split by time, on Stellar.

[![Checks](https://github.com/late-cat/playsplit/actions/workflows/checks.yml/badge.svg)](https://github.com/late-cat/playsplit/actions/workflows/checks.yml)

### [▶ Open the live site](https://playsplit-beige.vercel.app)

No wallet and no sign-up needed. Runs on Stellar **testnet**, with test dollars that have no value.

<a href="https://playsplit-beige.vercel.app"><img src="docs/media/home.jpg" width="880" alt="The Playsplit home page: Your AI built the game. Now it can get paid." /></a>

</div>

## Three games to try

| Skywake | Jungle Sniper | Emberwing |
| :---: | :---: | :---: |
| [<img src="docs/media/skywake.gif" width="248" alt="Riding an electric hydrofoil past jumping dolphins" />](https://playsplit-beige.vercel.app/#/play/1) | [<img src="docs/media/jungle-sniper.gif" width="248" alt="Hunting in the jungle with a sniper rifle" />](https://playsplit-beige.vercel.app/#/play/2) | [<img src="docs/media/emberwing.gif" width="248" alt="Flying a dragon that burns a fortress city" />](https://playsplit-beige.vercel.app/#/play/3) |
| Ride an electric hydrofoil | One shot, read the wind | Burn cities from dragonback |

## How it works

<img src="docs/media/split.svg" width="100%" alt="A five dollar pass goes to Playsplit, which keeps 5 percent and splits the rest between three games by the time played in each" />

1. **Open a pass.** The contract holds the $5, not us.
2. **Play anything.** The site counts seconds while the game says it is being played, and the player signs them onto the pass. The
   contract refuses more seconds than have really passed.
3. **Settle.** One transaction pays every game its part, and splits each part again between the people who made it. A pass
   settles once. If the player disappears, anyone can settle it after 30 days. An unplayed pass goes back to whoever paid.
4. **Withdraw.** Makers take their money out whenever they like. No minimum, no approval, no ads.

| The receipt | Choosing a wallet |
| :---: | :---: |
| <img src="docs/media/receipt.jpg" width="385" alt="A receipt showing 3.48 dollars to Skywake, 1.27 to Emberwing and a 25 cent fee" /> | <img src="docs/media/wallets.jpg" width="385" alt="The wallet dialog with Varial, xBull and Albedo" /> |

**A wallet is asked once.** It pays for the pass, owns the games you publish and receives what they earn. A key kept in the browser
signs the playtime, so no wallet window interrupts a game, and that key can only spend the pass it was given.

## Who it is for

Making a web game now takes days. Getting paid for one still means ads, a store, or a publisher. Playsplit is for the solo makers and
small teams in that gap, including people whose coding agent wrote the game. Copy one line to the agent and it reads
[`agent.md`](site/public/agent.md), adds the kit and fills in the listing. The maker checks it and presses Publish.

<img src="docs/media/publish.jpg" width="100%" alt="The publishing page, filled in, with a preview and a test run" />

| | |
| --- | --- |
| **Test run** | Your game runs in the same frame players get, and you see what the kit reports, before anything is signed |
| **Your game stays yours** | The kit can name your address as the owner. The site stops counting playtime for a listing made by anybody else, and marks yours as verified |
| **Change it any time** | New link, picture or shares, closed or open again. Only the owner's signature can do it |
| **Shared earnings** | Up to three teammates, paid by the contract. Addresses are checked for typing slips |
| **Your numbers** | Players, passes, time and money for each game over the last 7 days, with a CSV, all read from contract events |
| **Safe framing** | Games run in a sandbox without the wallet, the page, the camera, the microphone or payments, under a strict [security policy](site/vercel.json) |

<div align="center"><img src="docs/media/phone.jpg" width="780" alt="The home, publishing and earnings pages on a phone" /></div>

## How to run

You need Node 22.12 or newer. The contracts are already on testnet, so there are no keys and no settings.

```sh
git clone https://github.com/late-cat/playsplit && cd playsplit/site && npm install && npm run dev
```

Open http://127.0.0.1:5199 and press **Play with a free pass**. To use your own wallet, press **Connect wallet**: Varial (formerly
Freighter), xBull and Albedo work, set to Test Net.

| Check | Command |
| --- | --- |
| Contracts, 13 tests (needs Rust) | `cargo test` |
| Site, 9 tests | `cd site && npm test` |
| Real passes and payments on testnet, about a minute | `cd site && npm run test:chain` |

## How it is built

<img src="docs/media/structure.svg" width="100%" alt="The player and the game meet in the site, which has no server and talks to two contracts on Stellar testnet" />

```
contracts/
  playsplit/      listings, passes, playtime, the split, withdrawals
  starter/        testnet only: a free $5 pass in one transaction
site/
  public/kit.js   the one file a game adds
  public/agent.md instructions for coding agents
  src/chain.ts    every Stellar read and write
  src/kit.ts      what a framed game may say, and who really owns it
  src/pages/      home, play, publish, earnings, wallet
scripts/          deploy the contracts, list the launch games
```

### On testnet

| | |
| --- | --- |
| Playsplit contract | [`CDJ44GVK…XIGC2SX`](https://stellar.expert/explorer/testnet/contract/CDJ44GVK5KJPKGLLTF435OUH7LRWUVSCPHBOOCWAMSSUBLQZPXIGC2SX) |
| Starter contract | [`CANQSLQX…N77LUNVS`](https://stellar.expert/explorer/testnet/contract/CANQSLQXUCK556PAVI6O6AWJQUSGQZORPNPHAPNUSI4RXQSJN77LUNVS) |
| The pass in the receipt above | [`ef7b779c…`](https://stellar.expert/explorer/testnet/tx/ef7b779cf157102ccd28dc566441484962deeeb59ae925c59e50a7652a0ac351) |
| A pass paid by one account, played by another key | [`595d4a3d…`](https://stellar.expert/explorer/testnet/tx/595d4a3d0e41482eaa4006591cdc905473da2e774d847cba836d2adaed2ee1d6) |

`stellar contract build` gives the same bytes as the deployed contracts. SHA-256: `df606c79…1df29fd5f` (playsplit) and `45f355ae…f17e1879`
(starter).

### Stellar features it leans on

- **The starter contract opens the player's test dollar account line itself**, which Protocol 26 made possible. A new player needs one
  signature, not three.
- **One transaction, two signers.** The wallet approves the payment and the browser key accepts the pass, together.
- **Contract events are the database.** Live payouts, weekly numbers and the CSV are read from them.

To deploy your own: `scripts/deploy.sh`, then `scripts/seed.sh`, then `site/scripts/bindings.sh`.

## What it does not do yet

- **Playtime is not proof of a human.** The site measures it and the player signs it. A player who cheats can only
  redirect their own $5, never anyone else's, and a maker who plays their own game loses the fee. That stops being enough if
  passes are ever given away for real money, so the free pass exists on testnet only.
- **Without a wallet, the account is a key in the browser.** That is fine for test money and wrong for real money.
- **The owner check is done by the site, not by the contract.** It works once a game's kit names its owner.
- **New shares also apply to passes that are not settled yet.** Teammates have to trust the owner on that.
- **The three launch games are not yet updated with the kit online**, so for now they are counted while they have focus.
- **The contracts have not been audited.**
- A game without the kit is counted while its window has focus, which is less exact.

## What was made for this hackathon

Everything in this repository. The three launch games, [Skywake](https://skywake.pages.dev),
[Jungle Sniper](https://jungle-sniper.pages.dev) and [Emberwing](https://emberwing-9pe.pages.dev), are earlier work by the same
author and live in their own repositories. Only their Playsplit kit hook is new.

## Licence

[MIT](LICENSE), by Bapi Mondal. Other people's work used here is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
