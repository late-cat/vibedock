<div align="center">

<h1><img src="docs/media/logo.svg" width="330" alt="VibeDock" /></h1>

**Your AI built the game. Now it can get paid.**

No ads. No store. No publisher. Just players paying for the minutes they play.

VibeDock is a home for web games. Players pay 10 cents a minute and get the rest of their money back.<br/>
A contract on Stellar pays the maker, and the original too when somebody remixes it.

[![Checks](https://github.com/late-cat/vibedock/actions/workflows/checks.yml/badge.svg)](https://github.com/late-cat/vibedock/actions/workflows/checks.yml)

### [▶ Open the live site](https://vibedock-games.vercel.app)

**Try it in a minute:** open a game, connect with **your fingerprint** or a Stellar wallet, play, then press **Finish** and read the receipt.<br/>
Nothing to install. It runs on Stellar testnet, so the XLM you pay with is free.

<a href="https://vibedock-games.vercel.app"><img src="docs/media/screens/home-2.jpg" width="880" alt="The VibeDock home page" /></a>

[Games](#games-to-try) · [For players](#for-players-pay-by-the-minute) · [For makers](#for-makers-publish-a-game) · [Remixes](#remixes-the-original-gets-paid) · [Dashboard](#the-dashboard) · [On Stellar](#built-on-stellar) · [Run it](#run-it-yourself) · [Project structure](#project-structure) · [Limits](#what-it-does-not-do-yet)

</div>

## Games to try

**Real games, not demos. Pay for a minute, not for a promise.**

Three full 3D games are listed, so there is something worth paying for. Each has its own open repository, built on Three.js.

| Skywake | Jungle Sniper | Emberwing |
| :---: | :---: | :---: |
| [<img src="docs/media/skywake.gif" width="248" alt="Riding an electric hydrofoil past jumping dolphins" />](https://vibedock-games.vercel.app/#/play/1) | [<img src="docs/media/jungle-sniper.gif" width="248" alt="Hunting in the jungle with a sniper rifle" />](https://vibedock-games.vercel.app/#/play/2) | [<img src="docs/media/emberwing.gif" width="248" alt="Flying a dragon that burns a fortress city" />](https://vibedock-games.vercel.app/#/play/3) |
| **Ride an electric hydrofoil.** Three bays, real lift and balance, living water, dolphins and a voiced coach | **One shot, read the wind.** Five hunts from dawn to midnight, bullet drop, wildlife that reacts, a monsoon | **Burn cities from dragonback.** Three chapters, a dragon with 55 bones, towns that catch fire and fall |
| [**▶ Play**](https://vibedock-games.vercel.app/#/play/1) · [**Source code**](https://github.com/late-cat/skywake) | [**▶ Play**](https://vibedock-games.vercel.app/#/play/2) · [**Source code**](https://github.com/late-cat/jungle-sniper) | [**▶ Play**](https://vibedock-games.vercel.app/#/play/3) · [**Source code**](https://github.com/late-cat/emberwing) |

Two small games are there to copy from: [Orbit Hop](docs/games/orbit-hop/index.html), one open file, and
[Night Shift](docs/games/night-shift/index.html), a remix of it.

## For players: pay by the minute

**Bored after a minute? You paid ten cents.**

<img src="docs/media/split.svg" width="100%" alt="Twenty minutes over three games cost 2 dollars of a 5 dollar pass. Each game is paid for its minutes, VibeDock keeps 5 percent, and 3 dollars go back to the player" />

1. **Choose the wallet that pays, and start a pass.** It holds 20 test XLM, worth $5, and opens every game. No wallet, no pass, no play.
2. **Play.** Every game costs 10 cents a minute, from the moment it opens, menus included. The meter is always on screen. It stops
   while you pause, switch tabs or touch nothing for a minute.
3. **Finish.** One transaction pays every maker for your minutes, less our 5%, and sends the rest back to you.

| The Games page | Before a game opens |
| :---: | :---: |
| <img src="docs/media/screens/games.jpg" width="385" alt="The Games page: one big game with its clip running, and the list below" /> | <img src="docs/media/screens/gate-3.jpg" width="385" alt="The card in front of a game: the balance in your wallet, what goes on the pass, what is free and what comes back" /> |
| **The receipt** | **Choosing a wallet** |
| <img src="docs/media/screens/receipt.jpg" width="385" alt="A receipt: time played, what it cost, what went back to the player, and who got the rest" /> | <img src="docs/media/screens/wallets-3.jpg" width="385" alt="The wallet dialog: make a new passkey wallet, or connect Varial, xBull or Albedo" /> |

**One approval, then nothing in your way.** You approve one payment, for the pass. A key in the browser then signs your playtime, so no
wallet window interrupts a game. That key can only spend the pass it was given.

**No wallet? Your fingerprint makes one.** Pick **Passkey wallet**, touch the sensor, and in about ten seconds you own a new Stellar
wallet. Nothing to install, and no words to write down. It starts empty, and you fill it yourself: move XLM from a wallet you have, or
take free test XLM from Stellar's test network. If your password manager syncs passkeys, the same wallet opens on your other devices.

## For makers: publish a game

**One line of code between your game and its first payday.**

Making a web game now takes days. Getting paid for one still means ads, a store or a publisher. Here it takes three steps:

1. **Host the game anywhere**, and paste its link on the [publishing page](https://vibedock-games.vercel.app/#/publish).
2. **Add one line** to the game's page. The site writes it for you, with your wallet's address in it:

   ```html
   <script src="https://vibedock-games.vercel.app/kit.js" data-owner="YOUR_WALLET"></script>
   ```

3. **Press Check my game**, then **Publish**. Nobody has to approve it.

<img src="docs/media/screens/publish.jpg" width="100%" alt="The publishing page: the listing on the left, and the three steps that prove the game is yours on the right" />

**Why the line?** Anybody can paste a link to your game, but only you can change its page. The line names the wallet that may earn
from it. A listing by anybody else is refused, and never charges a player.

| Also there for makers | |
| --- | --- |
| **Let an agent do it** | [`agent.md`](site/public/agent.md) tells a coding agent how to add the line and fill in the listing. You check it and publish |
| **Start from GitHub** | Paste a repository, and the title, description and links are filled in |
| **Drop in a cover** | The picture is cut to size and kept on Stellar, so there is nothing to host |
| **Share the earnings** | Up to three teammates, paid by the contract |
| **Free pauses** | Tell the kit when your game is paused, and the meter stops |
| **Only on VibeDock** | Add `data-only` to the line, and the game's own address leads players here |

## Remixes: the original gets paid

**Copies earn nothing. Remixes pay everyone.** An AI can copy a web game in a minute, so a remix here pays the game it came from.

<img src="docs/media/remix.svg" width="100%" alt="A player puts 20 XLM on a pass and plays a remix for ten minutes. It costs one dollar: 5 cents to VibeDock, 76 cents to the remix and 19 cents to its original. 4 dollars go back to the player" />

This is a real pass from our automated check. [Read it on Stellar](https://stellar.expert/explorer/testnet/tx/f41b88831974757f1f467fc119c6eab5c231f568576ce3db0244331904ff4b7b).

- The original's owner sets a royalty. The remixer accepts it by publishing, and after that nobody can change it.
- It works down a line: a remix of a remix pays its parent, and the parent pays the original out of that.

| | Ads | Buying each game | Subscription catalogues | **VibeDock** |
| --- | --- | --- | --- | --- |
| Who decides what a maker gets | The ad network | The price tag | Usually a private deal | **The player's own minutes** |
| Where one player's money goes | They pay nothing | To the store and one maker | Into a shared pot | **Only to the games that player played** |
| If they stop after a minute | Nothing to lose | They paid the full price | They paid the month | **They paid 10 cents** |
| Who can check the maths | The network | The store | The platform | **Anyone, for every payout** |
| When somebody remixes your game | Nothing | Nothing | Nothing | **You are paid, by contract** |

**What is new.** Royalties for originals exist elsewhere. Story has them for registered IP, and
[YouGame](https://yougame.co/terms) for remixes on its own platform, through purchases in its own coins. We did not find these three together:
the royalty follows **minutes played**, a **public contract** holds and splits the money, and the game stays **on the maker's own host**.

## The dashboard

**Every cent has a receipt.** It has two sides, and every figure is read from the contract's events.

**Playing** is for players: the open pass, what would come back right now, and a receipt with proof for every pass.

<img src="docs/media/screens/playing-2.jpg" width="100%" alt="The Playing side of the dashboard: passes, time played, and what each game got from every pass" />

**Publishing** is for makers: money ready to withdraw as XLM, earnings by day, players, playtime, and every game with its own breakdown.
Edit a listing, unpublish it with one click, or download all payouts as a CSV.

<img src="docs/media/screens/dashboard.jpg" width="100%" alt="The Publishing side: money ready to withdraw, seven days of earnings, players, playtime, and every game" />

Everything works on a phone too.

<div align="center"><img src="docs/media/screens/phone-2.jpg" width="780" alt="The home, games and dashboard pages on a phone" /></div>

## Built on Stellar

**We cannot touch the money. That is the point.** No function in the contract lets us change a split, pause a payout or take a balance. Our 5% fee is fixed in it too.

<img src="docs/media/architecture-2.svg" width="100%" alt="The player and the game meet in the site, which has no server and talks to three contracts on Stellar testnet" />

There is no server. The site reads and signs, and three Soroban contracts do the rest:

| Contract on testnet | What it does | SHA-256 of its code |
| --- | --- | --- |
| [`CA7OIHBE…C43L624KA`](https://stellar.expert/explorer/testnet/contract/CA7OIHBEUUAURA4RTHR2LZCOXIS6D4CW2NSPDM6ZTVDIUYPC43L624KA) | **vibedock**: listings, passes, playtime, royalties, withdrawals | `bc33435c…4d564387` |
| [`CDDFSLPR…DHTMXRN7X`](https://stellar.expert/explorer/testnet/contract/CDDFSLPRSIMRMMKVYU4SGMKHYLOMVUEUQLZC5SJYSFUJKOEDHTMXRN7X) | **till**: XLM becomes a pass, refunds and earnings become XLM. Testnet only | `cbed759a…587a96cc` |
| [`CAHUQKP6…FMPI2NXTN`](https://stellar.expert/explorer/testnet/contract/CAHUQKP6P3PXBFYL5Y6DSN5K5Q4HDBHEPPVSB3VNJ4RM6ZLFMPI2NXTN) | **covers**: cover pictures, each under its own hash | `aea24c46…3b89ffec` |

`stellar contract build` gives the same bytes as the deployed code. All three are listed in the
[Stellar Registry](https://testnet.rgstry.xyz/contracts/unverified) as `unverified/vibedock`, `unverified/vibedock-till` and
`unverified/vibedock-covers`. "Unverified" is the registry's open section, where anybody can add a name.

| See it happen on these contracts | Transaction |
| --- | --- |
| A wallet pays 20 XLM, and a browser key gets the pass | [`74e00a92…`](https://stellar.expert/explorer/testnet/tx/74e00a927bf92ba0a93afd04706b76e868ed2b8e415bba3ac1431d249845cfcc) |
| That pass finishes, and the wallet gets the rest back | [`c3cb2310…`](https://stellar.expert/explorer/testnet/tx/c3cb2310ef14f4117948e7365ab5438c017c23c623667559b23b78d440748365) |
| **A passkey account pays for a pass** with one fingerprint | [`86b14932…`](https://stellar.expert/explorer/testnet/tx/86b14932e3851f9b1b8109fadba4d547146eda3a9320791e5c4c6877c97060a7) |
| Ten minutes on a remix: the original is paid | [`f41b8883…`](https://stellar.expert/explorer/testnet/tx/f41b88831974757f1f467fc119c6eab5c231f568576ce3db0244331904ff4b7b) |
| The receipt pictured above: 82 seconds over three games, 14 cents | [`ffb6c57e…`](https://stellar.expert/explorer/testnet/tx/ffb6c57e7f114c41f6d6b0c5dced95bb4f2ba5082fb6bc62168bfb80a452c097) |
| A maker takes earnings out as XLM | [`e57d7c04…`](https://stellar.expert/explorer/testnet/tx/e57d7c0469c1ff258d05eb21e2331c9b1c264ff51d124461898e2467a227dcf9) |

**What Stellar makes possible here**

- **One approval does everything.** Paying XLM, issuing the test dollars and opening the pass are one transaction. So is finishing with a refund.
- **One transaction, two signers.** The wallet approves the payment, and the browser key accepts the pass.
- **A fingerprint is a wallet.** A passkey opens an [OpenZeppelin smart account](https://github.com/OpenZeppelin/stellar-contracts), through the
  [Smart Account Kit](https://github.com/stellar/smart-account-kit). It pays for passes, owns games and receives earnings, on the
  same contracts as every other wallet. The browser key pays its network fees, so this needs no server either.
- **No trustline step (Protocol 26).** Holding a token on Stellar normally needs a setup transaction first. Our contract opens the
  player's test-dollar line itself with the new [`trust`](contracts/till/src/lib.rs) call, inside the payment.
- **Contract events are the database.** The dashboard, the [open numbers](https://vibedock-games.vercel.app/#/numbers) and the CSV come from them.

### The hard parts

| Problem | What we did | Where |
| --- | --- | --- |
| The original could raise its royalty while a remixer is signing | The remixer signs the exact percent. If it moved, the contract refuses | [`check_terms`](contracts/vibedock/src/lib.rs) |
| A pass could grow too big to pay out, and lock its money | At most 8 games, lines of 3 and teams of 4. A test finishes the largest possible pass and measures it | [`the_largest_pass_can_be_settled`](contracts/vibedock/src/test.rs) |
| Rounding could create or lose money | The last share takes the remainder. A test invents 200 random worlds of teams, remixes and players, and every one must balance to the last unit | [`random_passes_never_make_or_lose_money`](contracts/till/src/random.rs) |
| A wallet window in the middle of a game | The wallet signs once and pays. A browser key signs playtime, and can only spend that pass | [`buy_pass`](contracts/till/src/lib.rs) |
| A passkey account on a new device | The passkey names itself, an indexer names the account, and the ledger shows how it began. Every step is verified before it opens | [`passkey.ts`](site/src/passkey.ts) |
| A refund has to reach the wallet that paid, as XLM | The contract only finishes a pass through the till, which burns the unused test dollars and sends the XLM back in the same transaction | [`finish`](contracts/till/src/lib.rs) |
| Players could claim hours they never played | The contract refuses more seconds than have really passed, over all games together, and never charges more than the pass holds | [`log_play`](contracts/vibedock/src/lib.rs) |
| Farming your own game | A pass never pays out more than was paid in, so it costs the 5% fee every time. Your own playtime does not lift your game up the list either | [`farming_your_own_game_loses_the_fee`](contracts/vibedock/src/test.rs) |

## Run it yourself

You need Node 22.12 or newer. The contracts are already on testnet, so there are no keys and no settings.

```sh
git clone https://github.com/late-cat/vibedock && cd vibedock/site && npm install && npm run dev
```

Open http://localhost:5199. Passkeys need that name, not the number. To use your own wallet, set Varial (formerly Freighter), xBull or Albedo to Test Net.

| Check | Command |
| --- | --- |
| Contracts, 24 tests (needs Rust) | `cargo test` |
| Site, 25 tests | `cd site && npm test` |
| Real transactions on testnet, about three minutes | `cd site && npm run test:chain` |

To deploy your own contracts: `scripts/deploy.sh`, then `scripts/seed.sh`, then `site/scripts/bindings.sh`.

## Project structure

```
vibedock/
├── contracts/                 Soroban contracts in Rust, each with its tests
│   ├── vibedock/              listings, passes, playtime, royalties, withdrawals
│   ├── till/                  test XLM in, test XLM out
│   └── covers/                cover pictures
├── site/                      the website: React, TypeScript, Vite, Tailwind
│   ├── public/
│   │   ├── kit.js             the one file a game adds
│   │   ├── agent.md           publishing guide for coding agents
│   │   └── covers/            pictures and clips of the three games
│   ├── src/
│   │   ├── pages/             one file for each page
│   │   ├── parts/             what the pages are made of: cards, meter, receipt, dialogs
│   │   ├── contracts/         contract clients, generated
│   │   ├── chain.ts           every Stellar read and write
│   │   ├── player.tsx         the account, the open pass and the meter
│   │   ├── kit.ts             what a framed game may say, and who really owns it
│   │   ├── split.ts           who gets what from a pass
│   │   ├── lineage.ts         who a remix pays, and how much
│   │   ├── wallets.ts         Varial, xBull and Albedo
│   │   ├── passkey.ts         an account opened with a fingerprint
│   │   └── deployment.json    contract addresses
│   ├── scripts/               checks that run on testnet
│   └── tests/                 quick checks that need no network
├── docs/
│   ├── games/                 Orbit Hop and its remix Night Shift, to copy from
│   └── media/                 pictures in this README
├── scripts/                   deploy the contracts, list the launch games
└── .github/workflows/         tests on every push
```

## What it does not do yet

- **Playtime is not proof of a human.** The site measures it and the player signs it. A cheat can only redirect their own pass.
- **A cheat could pay a little less.** Playtime is saved about every two minutes and on Finish. Somebody who knows how could drop the
  last unsaved stretch.
- **The owner check is done by the site.** A contract cannot open a web page. Somebody who downloads a game's files can put their own
  wallet in the line and host the copy. No website can stop that, so we make the honest way pay better.
- **`data-only` is a door, not a lock.** It turns ordinary visitors into players. Somebody who knows how can take a browser game apart.
- **A passkey belongs to this site's address,** and the software that connects it to Stellar has not been audited yet.
- **The test dollar is ours, at 4 test XLM each.** On mainnet the contract would hold USDC, and there would be no till.
- **It is built for hundreds of games.** Testnet keeps events for about a week. Beyond that it needs an indexer.
- **New shares also apply to passes that are still open,** so teammates have to trust the owner on that.
- **One price for every game,** and **the contracts have not been audited.**
