<div align="center">

<h1><img src="docs/media/logo.svg" width="330" alt="VibeDock" /></h1>

**Your AI built the game. Now it can get paid.**

A home for web games where players pay by the minute, only while they play, and get the rest of their money back. On Stellar.

[![Checks](https://github.com/late-cat/vibedock/actions/workflows/checks.yml/badge.svg)](https://github.com/late-cat/vibedock/actions/workflows/checks.yml)

### [▶ Open the live site](https://vibedock-games.vercel.app)

No wallet and no sign-up needed. Press **Play on test money**, play for a minute, press **Finish** and read the receipt.
Runs on Stellar **testnet**, with test money that has no value.

<a href="https://vibedock-games.vercel.app"><img src="docs/media/home.jpg" width="880" alt="The VibeDock home page: Your AI built the game. Now it can get paid." /></a>

</div>

## Why this is different

**An AI can copy a web game in a minute. So we made the copy pay the original.**

<img src="docs/media/remix.svg" width="100%" alt="A player puts 20 XLM on a pass and plays a remix for ten minutes. It costs one dollar: 5 cents to VibeDock, 76 cents to the remix and 19 cents to its original. 4 dollars go back to the player" />

This is one real pass from our automated check, and [you can read it on Stellar](https://stellar.expert/explorer/testnet/tx/f41b88831974757f1f467fc119c6eab5c231f568576ce3db0244331904ff4b7b).
The player opened only the remix. Its original was paid, and the player got 16 of their 20 XLM back, in the same transaction.

- **You cannot earn from a game that is not yours.** Anybody can paste a link, so a link proves nothing. The game itself has to
  name the wallet that lists it, in one line only its maker can add. If it names nobody or somebody else, players are not charged.
- **A remix earns, and so does the original.** The original's owner sets a royalty. The remixer accepts it by publishing. After that
  it is fixed: the contract has no function that changes it.
- **It works down a line.** A remix of a remix pays its parent, and the parent pays the original out of that.
- **It is paid by real playtime.** 10 cents a minute in every game, nothing in menus once a game says when it is being played,
  and nothing after you stop.

| | Ads | Buying each game | Subscription catalogues | **VibeDock** |
| --- | --- | --- | --- | --- |
| Who decides what a maker gets | The ad network | The price tag | Usually a private deal | **The player's own minutes** |
| Where one player's money goes | They pay nothing | To the store and one maker | Into a shared pot | **Only to the games that player played** |
| If they stop after a minute | Nothing to lose | They paid the full price | They paid the month | **They paid 10 cents** |
| Who can check the maths | The network | The store | The platform | **Anyone, for every payout** |
| When somebody remixes your game | Nothing | Nothing | Nothing | **You are paid, by contract** |

**What is new and what is not.** Paying the maker of an original is not a new idea. [Story](https://docs.story.foundation/concepts/royalty-module/overview.md)
does it on chain for registered IP. [YouGame](https://yougame.co/terms) lets game makers charge for remixes on its own platform, through
purchases counted in its own coins. We looked for all of these together and did not find them elsewhere:

1. The royalty follows **minutes played**, so a remix pays its original even if nobody buys anything in it.
2. A **public contract** splits and holds the money. We cannot change a rate, pause a payout or keep a balance.
3. The game stays **on the maker's own host**. A listing is one link, and it can point anywhere.

### The hard parts

| Problem | What we did | Where |
| --- | --- | --- |
| The original could raise its royalty while a remixer is signing | The remixer signs the exact percent. If it moved, the contract refuses | [`check_terms`](contracts/vibedock/src/lib.rs) |
| A pass could grow too big to pay out, and lock its money | At most 8 games, lines of 3 and teams of 4. A test finishes the largest possible pass and measures it | [`the_largest_pass_can_be_settled`](contracts/vibedock/src/test.rs) |
| Rounding could create or lose money | The last share takes the remainder. A test runs 25 passes through uneven teams and remixes, to the last unit | [`no_money_is_made_or_lost`](contracts/vibedock/src/test.rs) |
| A wallet window in the middle of a game | The wallet signs once and pays. A browser key signs playtime, and can only spend that pass | [`buy_pass`](contracts/till/src/lib.rs) |
| A refund has to reach the wallet that paid, as XLM | The contract only finishes a pass through the till, which burns the unused test dollars and sends the XLM back in the same transaction | [`finish`](contracts/till/src/lib.rs) |
| Players could claim hours they never played | The contract refuses more seconds than have really passed, over all games together, and never charges more than the pass holds | [`log_play`](contracts/vibedock/src/lib.rs) |
| Farming your own game | A pass never pays out more than was paid in, so it costs the 5% fee every time. Your own playtime does not lift your game up the list either | [`farming_your_own_game_loses_the_fee`](contracts/vibedock/src/test.rs) |

## Featured games to try

Three full 3D games by the same author, listed here to show VibeDock with games worth paying for. Together they are about 16,000
lines of JavaScript on Three.js, with no game engine, and each has its own open repository.

| Skywake | Jungle Sniper | Emberwing |
| :---: | :---: | :---: |
| [<img src="docs/media/skywake.gif" width="248" alt="Riding an electric hydrofoil past jumping dolphins" />](https://vibedock-games.vercel.app/#/play/1) | [<img src="docs/media/jungle-sniper.gif" width="248" alt="Hunting in the jungle with a sniper rifle" />](https://vibedock-games.vercel.app/#/play/2) | [<img src="docs/media/emberwing.gif" width="248" alt="Flying a dragon that burns a fortress city" />](https://vibedock-games.vercel.app/#/play/3) |
| **Ride an electric hydrofoil.** Three bays, real lift and balance, living water, dolphins and a voiced coach | **One shot, read the wind.** Five hunts from dawn to midnight, bullet drop, wildlife that reacts, a monsoon | **Burn cities from dragonback.** Three chapters, a dragon with 55 bones, towns that catch fire and fall |
| [**▶ Play**](https://vibedock-games.vercel.app/#/play/1) · [**Source code**](https://github.com/late-cat/skywake) | [**▶ Play**](https://vibedock-games.vercel.app/#/play/2) · [**Source code**](https://github.com/late-cat/jungle-sniper) | [**▶ Play**](https://vibedock-games.vercel.app/#/play/3) · [**Source code**](https://github.com/late-cat/emberwing) |

**You need no wallet and no XLM for any of the three.** Press Play, and the site makes a test account and fills it with free test
money. The meter then runs exactly as it would for a paying player. With a wallet connected, it asks that wallet instead.

They play only on VibeDock. Opened at its own address, each one shows a card that leads back here.

Two small games are there to copy from: [Orbit Hop](docs/games/orbit-hop/index.html), one open file, and
[Night Shift](docs/games/night-shift/index.html), a remix of it.

## How it works

<img src="docs/media/split.svg" width="100%" alt="Twenty minutes over three games cost 2 dollars of a 5 dollar pass. Each game is paid for its minutes, VibeDock keeps 5 percent, and 3 dollars go back to the player" />

1. **Start a pass.** It puts 20 test XLM, worth $5, on the meter. The contract holds it, not us.
2. **Play anything.** Every game costs 10 cents a minute, only while it says it is being played. The meter is always on screen. The
   player signs the seconds onto the pass, and the contract refuses more than have really passed.
3. **Finish.** One transaction pays each game for its minutes, splits that between the people who made it, sends royalties up the
   line, and gives the player the rest back. If a player disappears, anyone can finish the pass after 30 days. The rest still
   goes to whoever paid.
4. **Withdraw.** Makers take out what they earned as XLM, whenever they like. No minimum, no approval, no ads.

| The receipt | Choosing a wallet |
| :---: | :---: |
| <img src="docs/media/receipt.jpg" width="385" alt="A receipt: time played, what it cost, what went back to the player, and who got the rest" /> | <img src="docs/media/wallets.jpg" width="385" alt="The wallet dialog with Varial, xBull and Albedo" /> |

**A wallet is asked once.** It pays for the pass, owns the games you publish and receives what they earn. A key kept in the browser
signs the playtime, so no wallet window interrupts a game, and that key can only spend the pass it was given.

## Who it is for

Making a web game now takes days. Getting paid for one still means ads, a store, or a publisher. VibeDock is for the solo makers and
small teams in that gap, including people whose coding agent wrote the game. **One line in the game's page is the whole setup**, and
nothing else in the game changes:

```html
<script src="https://vibedock-games.vercel.app/kit.js" data-owner="YOUR_WALLET"></script>
```

It proves the game is yours and starts the meter. The publishing page writes it for you and checks that it works. An agent can do
all of it from [`agent.md`](site/public/agent.md). Two extras are optional: tell the kit when somebody is really playing, so menus
are free, and add `data-only` so that the game runs only on VibeDock.

<img src="docs/media/publish.jpg" width="100%" alt="The publishing page, filled in, with a preview and a test run" />

### One dashboard, two sides

**Playing** shows a player their open pass, what they would get back right now, their week, and a receipt with proof for every pass. With a
wallet connected it covers every browser they played in. **Publishing** shows a maker earnings, players, visits, playtime, how many came
back, and what is still on the way from passes nobody has finished yet.

<img src="docs/media/playing.jpg" width="100%" alt="The Playing side of the dashboard: passes, time played, and what each game got from every pass" />

### One maker, many games

<img src="docs/media/dashboard.jpg" width="100%" alt="The dashboard: money ready to withdraw, seven days of earnings, players, playtime, and every game with its own figures and buttons" />

| | |
| --- | --- |
| **Publishing side** | Money ready to withdraw, your part by day, players and time over all your games. It refreshes itself |
| **Each game's breakdown** | What players paid, royalties in and out, and what every teammate gets |
| **Publish and unpublish** | One click each way. Time already played is still paid |
| **Your own page** | One link that lists everything you have published |
| **Start from GitHub** | Paste a repository and the title, description and links are filled in |
| **Test run** | Your game runs in the same frame players get, and you see what it reports, before anything is signed. It has to name your wallet |
| **Your game stays yours** | Only the wallet your game names can earn from it. A listing by anybody else is refused, and never charges a player |
| **Change it any time** | New link, picture, shares or royalty for future remixes. Only the owner's signature can do it |
| **Shared earnings** | Up to three teammates, paid by the contract. Addresses are checked for typing slips |
| **Your books** | Every payout with its proof, by game, with a CSV. All read from contract events |
| **Safe framing** | Games run in a sandbox without the wallet, the page, the camera, the microphone or payments, under a strict [security policy](site/vercel.json) |

<div align="center"><img src="docs/media/phone.jpg" width="780" alt="The home, publishing and dashboard pages on a phone" /></div>

## How to run

You need Node 22.12 or newer. The contracts are already on testnet, so there are no keys and no settings.

```sh
git clone https://github.com/late-cat/vibedock && cd vibedock/site && npm install && npm run dev
```

Open http://127.0.0.1:5199 and press **Play on test money**. To use your own wallet, press **Connect wallet**: Varial (formerly
Freighter), xBull and Albedo work, set to Test Net.

| Check | Command |
| --- | --- |
| Contracts, 21 tests (needs Rust) | `cargo test` |
| Site, 22 tests | `cd site && npm test` |
| On testnet: real passes, a remix, a wallet, and one maker with six games who cashes out. About three minutes | `cd site && npm run test:chain` |

## How it is built

<img src="docs/media/structure.svg" width="100%" alt="The player and the game meet in the site, which has no server and talks to two contracts on Stellar testnet" />

```
contracts/
  vibedock/       listings, passes, playtime, the charge, royalties, withdrawals
  till/           testnet only: XLM becomes a pass, refunds and earnings become XLM
site/
  public/kit.js   the one file a game adds
  public/agent.md instructions for coding agents
  src/chain.ts    every Stellar read and write
  src/kit.ts      what a framed game may say, and who really owns it
  src/lineage.ts  who a remix pays, and how much
  src/pages/      home, play, publish, remix, dashboard, maker page, open numbers, wallet
docs/games/       Orbit Hop and its remix Night Shift, to copy from
scripts/          deploy the contracts, list the launch games
```

### On testnet

| | |
| --- | --- |
| VibeDock contract | [`CA7OIHBE…C43L624KA`](https://stellar.expert/explorer/testnet/contract/CA7OIHBEUUAURA4RTHR2LZCOXIS6D4CW2NSPDM6ZTVDIUYPC43L624KA) |
| Till contract | [`CDDFSLPR…DHTMXRN7X`](https://stellar.expert/explorer/testnet/contract/CDDFSLPRSIMRMMKVYU4SGMKHYLOMVUEUQLZC5SJYSFUJKOEDHTMXRN7X) |
| Ten minutes on a remix: the original is paid, $4 goes back | [`f41b8883…`](https://stellar.expert/explorer/testnet/tx/f41b88831974757f1f467fc119c6eab5c231f568576ce3db0244331904ff4b7b) |
| One account pays 20 XLM, another key plays | [`3564855f…`](https://stellar.expert/explorer/testnet/tx/3564855fb7bee7d93b49415560de8ff77aa012bf73ba33d092c5fce723c0e1d1) |
| That pass finishes, and the wallet that paid gets the rest | [`423cd809…`](https://stellar.expert/explorer/testnet/tx/423cd809e6555b8e3a409d5d822d16d062826f186a160612f8e253aa115b16c2) |
| The receipt in the picture above: 43 seconds, 7 cents | [`dfc06322…`](https://stellar.expert/explorer/testnet/tx/dfc063225cd595cba1c1bbaa4d2b9160074415c9cc7990cbef71e733244df24d) |
| A maker takes earnings out as XLM | [`3badaf82…`](https://stellar.expert/explorer/testnet/tx/3badaf8206d9e30a3c86aaa74eb8dc4dbffaf7ba674f355439a98007ec237c4a) |

`stellar contract build` gives the same bytes as the deployed contracts. SHA-256: `bc33435c…4d564387` (vibedock) and
`cbed759a…b587a96cc` (till).

### Stellar features it leans on

- **One approval does everything.** The till takes the XLM, opens the player's test dollar line, issues the dollars and opens the pass
  in one transaction. Finishing with a refund is one, and so is cashing out. The till issues dollars only for XLM it holds, so every one can be paid out.
- **One transaction, two signers.** The wallet approves the payment and the browser key accepts the pass, together.
- **Contract events are the database.** The dashboard, the [open numbers](https://vibedock-games.vercel.app/#/numbers) and the CSV are read from them.
- **Listings are read straight from the ledger**, 200 games in one request, with no server in between.

To deploy your own: `scripts/deploy.sh`, then `scripts/seed.sh`, then `site/scripts/bindings.sh`.

## What it does not do yet

- **Playtime is not proof of a human.** The site measures it and the player signs it. A player who cheats can only
  redirect their own $5, never anyone else's, and a maker who plays their own game loses the fee. That stops being enough if
  passes are ever given away for real money.
- **Without a wallet, the account is a key in the browser.** That is fine for test money and wrong for real money.
- **The owner check is done by the site, not by the contract,** which cannot open a web page. Somebody who downloads a game's files
  can put their own wallet in that line and host the copy. No website can stop that. We make the honest way pay better.
- **Only on VibeDock is a door, not a lock.** It turns ordinary visitors into players. Somebody who knows how can still take a
  browser game apart.
- **The dollar is ours and the rate is fixed.** 4 test XLM is $1. On mainnet the contract would hold USDC, and there would be no till.
- **It is built for hundreds of games, not millions.** The browser reads the whole list, and testnet keeps events for about a week.
  Beyond that it needs an indexer.
- **New shares also apply to passes that are still open.** Teammates have to trust the owner on that.
- **The contracts have not been audited.**
- **One price.** 10 cents a minute for every game. Makers cannot set their own yet.

## What was made for this hackathon

Everything in this repository. The three launch games, [Skywake](https://github.com/late-cat/skywake),
[Jungle Sniper](https://github.com/late-cat/jungle-sniper) and [Emberwing](https://github.com/late-cat/emberwing), are earlier work by the same
author and live in their own repositories. Only their VibeDock kit and its hook are new.

## Licence

[MIT](LICENSE), by Bapi Mondal. Other people's work used here is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
