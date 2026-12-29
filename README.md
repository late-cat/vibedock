<div align="center">

<h1><img src="docs/media/logo.svg" width="330" alt="VibeDock" /></h1>

**Your AI built the game. Now it can get paid.**

A home for web games where one player pass pays the games they actually play, split by time, on Stellar.

[![Checks](https://github.com/late-cat/vibedock/actions/workflows/checks.yml/badge.svg)](https://github.com/late-cat/vibedock/actions/workflows/checks.yml)

### [▶ Open the live site](https://vibedock-games.vercel.app)

No wallet and no sign-up needed. Runs on Stellar **testnet**, with test money that has no value.

<a href="https://vibedock-games.vercel.app"><img src="docs/media/home.jpg" width="880" alt="The VibeDock home page: Your AI built the game. Now it can get paid." /></a>

</div>

## Why this is different

**An AI can copy a web game in a minute. So we made the copy pay the original.**

<img src="docs/media/remix.svg" width="100%" alt="A player pays 20 XLM. The five dollar pass pays 25 cents to VibeDock, 3 dollars 80 to Night Shift, the remix that was played, and 95 cents to Orbit Hop, its original" />

This is one real pass, and [you can check it on Stellar](https://stellar.expert/explorer/testnet/tx/f82a1ae057a77987b44d36ea1ad8aec9c2105ce8625b321dc4f4f61d7bca2204).
The player only opened Night Shift. The game it was made from got paid in the same transaction.

- **A copy earns nothing here.** The game itself names its owner, so when somebody else lists it as new, the site stops counting.
- **A remix earns, and so does the original.** The original's owner sets a royalty. The remixer accepts it by publishing. After that
  it is fixed: the contract has no function that changes it.
- **It works down a line.** A remix of a remix pays its parent, and the parent pays the original out of that.
- **It is paid by real playtime.** Nobody buys the game, and nobody has to report sales or send an invoice.

| | Ads | Buying each game | Subscription catalogues | **VibeDock** |
| --- | --- | --- | --- | --- |
| Who decides what a maker gets | The ad network | The price tag | Usually a private deal | **The player's own minutes** |
| Where one player's money goes | They pay nothing | To the store and one maker | Into a shared pot | **Only to the games that player opened** |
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
| A pass could grow too big to pay out, and lock its money | At most 8 games, lines of 3 and teams of 4. A test settles the largest possible pass and measures it | [`the_largest_pass_can_be_settled`](contracts/vibedock/src/test.rs) |
| Rounding could create or lose money | The last share takes the remainder. A test runs 25 passes through uneven teams and remixes, to the last unit | [`no_money_is_made_or_lost`](contracts/vibedock/src/test.rs) |
| A wallet window in the middle of a game | The wallet signs once and pays. A browser key signs playtime, and can only spend that pass | [`buy_pass`](contracts/till/src/lib.rs) |
| Players could claim hours they never played | The contract refuses more seconds than have really passed, over all games together | [`log_play`](contracts/vibedock/src/lib.rs) |
| Farming your own game | A pass never pays out more than was paid in, so it costs the 5% fee every time | [`farming_your_own_game_loses_the_fee`](contracts/vibedock/src/test.rs) |

## Games to try

| Skywake | Jungle Sniper | Emberwing |
| :---: | :---: | :---: |
| [<img src="docs/media/skywake.gif" width="248" alt="Riding an electric hydrofoil past jumping dolphins" />](https://vibedock-games.vercel.app/#/play/1) | [<img src="docs/media/jungle-sniper.gif" width="248" alt="Hunting in the jungle with a sniper rifle" />](https://vibedock-games.vercel.app/#/play/2) | [<img src="docs/media/emberwing.gif" width="248" alt="Flying a dragon that burns a fortress city" />](https://vibedock-games.vercel.app/#/play/3) |
| Ride an electric hydrofoil | One shot, read the wind | Burn cities from dragonback |

And two small ones that show remixing: [Orbit Hop](https://vibedock-games.vercel.app/#/play/4), one open file, and
[Night Shift](https://vibedock-games.vercel.app/#/play/5), its remix. [Make your own](https://vibedock-games.vercel.app/#/remix/4).

## How it works

<img src="docs/media/split.svg" width="100%" alt="A five dollar pass goes to VibeDock, which keeps 5 percent and splits the rest between three games by the time played in each" />

1. **Buy a pass.** It costs 20 test XLM and holds $5. The contract keeps the money, not us.
2. **Play anything.** The site counts seconds while the game says it is being played, and the player signs them onto the pass. The
   contract refuses more seconds than have really passed.
3. **Settle.** One transaction pays every game its part, and splits each part again between the people who made it. A pass
   settles once. A remix sends its royalty up the line in that same transaction. If the player disappears, anyone can settle it after 30 days. An unplayed pass goes back to whoever paid.
4. **Withdraw.** Makers take out what they earned as XLM, whenever they like. No minimum, no approval, no ads.

| The receipt | Choosing a wallet |
| :---: | :---: |
| <img src="docs/media/receipt.jpg" width="385" alt="A receipt for a pass split between Night Shift and Skywake, with the royalty to Orbit Hop and a 25 cent fee" /> | <img src="docs/media/wallets.jpg" width="385" alt="The wallet dialog with Varial, xBull and Albedo" /> |

**A wallet is asked once.** It pays for the pass, owns the games you publish and receives what they earn. A key kept in the browser
signs the playtime, so no wallet window interrupts a game, and that key can only spend the pass it was given.

## Who it is for

Making a web game now takes days. Getting paid for one still means ads, a store, or a publisher. VibeDock is for the solo makers and
small teams in that gap, including people whose coding agent wrote the game. Copy one line to the agent and it reads
[`agent.md`](site/public/agent.md), adds the kit and fills in the listing. The maker checks it and presses Publish.

<img src="docs/media/publish.jpg" width="100%" alt="The publishing page, filled in, with a preview and a test run" />

### One dashboard, two sides

**Playing** shows a player their open pass, how it would split right now, their week, and a receipt with proof for every pass. With a
wallet connected it covers every browser they played in. **Publishing** shows a maker earnings, players, visits, playtime, how many came
back, and what is still on the way from passes nobody has settled yet.

<img src="docs/media/playing.jpg" width="100%" alt="The Playing side of the dashboard: passes settled, time played, and what each game got from every pass" />

### One maker, many games

<img src="docs/media/dashboard.jpg" width="100%" alt="The dashboard: money ready to withdraw, seven days of earnings, players, playtime, and every game with its own figures and buttons" />

| | |
| --- | --- |
| **Publishing side** | Money ready to withdraw, your part by day, players and time over all your games. It refreshes itself |
| **Each game's breakdown** | What players paid, royalties in and out, and what every teammate gets |
| **Publish and unpublish** | One click each way. Time already played is still paid |
| **Your own page** | One link that lists everything you have published |
| **Start from GitHub** | Paste a repository and the title, description and links are filled in |
| **Test run** | Your game runs in the same frame players get, and you see what the kit reports, before anything is signed |
| **Your game stays yours** | The kit can name your address as the owner. The site stops counting playtime for a listing made by anybody else, and marks yours as verified |
| **Change it any time** | New link, picture, shares or royalty for future remixes. Only the owner's signature can do it |
| **Shared earnings** | Up to three teammates, paid by the contract. Addresses are checked for typing slips |
| **Your books** | Every payout with its proof, by game, with a CSV. All read from contract events |
| **Safe framing** | Games run in a sandbox without the wallet, the page, the camera, the microphone or payments, under a strict [security policy](site/vercel.json) |

<div align="center"><img src="docs/media/phone.jpg" width="780" alt="The home, remix and dashboard pages on a phone" /></div>

## How to run

You need Node 22.12 or newer. The contracts are already on testnet, so there are no keys and no settings.

```sh
git clone https://github.com/late-cat/vibedock && cd vibedock/site && npm install && npm run dev
```

Open http://127.0.0.1:5199 and press **Play on test money**. To use your own wallet, press **Connect wallet**: Varial (formerly
Freighter), xBull and Albedo work, set to Test Net.

| Check | Command |
| --- | --- |
| Contracts, 17 tests (needs Rust) | `cargo test` |
| Site, 18 tests | `cd site && npm test` |
| On testnet: real passes, a remix, a wallet, and one maker with six games who cashes out. About two minutes | `cd site && npm run test:chain` |

## How it is built

<img src="docs/media/structure.svg" width="100%" alt="The player and the game meet in the site, which has no server and talks to two contracts on Stellar testnet" />

```
contracts/
  vibedock/       listings, passes, playtime, the split, royalties, withdrawals
  till/           testnet only: XLM becomes a pass, earnings become XLM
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
| VibeDock contract | [`CBZXAJ3T…4U4HJW7C`](https://stellar.expert/explorer/testnet/contract/CBZXAJ3TUK5SN5SJCC3LKC2NV2MGUNQ6PHEX4OCYAD4UT2VS4U4HJW7C) |
| Till contract | [`CAB5JSYX…DD3G4BAJ`](https://stellar.expert/explorer/testnet/contract/CAB5JSYX3OOF4QUYQVO7TJ5DSRXWIW5IH4FDYTQYOLCS4XWADD3G4BAJ) |
| A remix pays its original | [`f82a1ae0…`](https://stellar.expert/explorer/testnet/tx/f82a1ae057a77987b44d36ea1ad8aec9c2105ce8625b321dc4f4f61d7bca2204) |
| One account pays 20 XLM, another key plays | [`3375029a…`](https://stellar.expert/explorer/testnet/tx/3375029a249bdecaa9d3c3f87421aa6be1445d11d54f330989eaf3ddce7a03b3) |
| A maker takes $9.50 out as 38 XLM | [`d3dbab33…`](https://stellar.expert/explorer/testnet/tx/d3dbab33dbeb724fb39a2a6f8f4d8d645ed605091dbba415769c6ca55c52ec78) |
| The pass in the receipt above | [`b6f95a6d…`](https://stellar.expert/explorer/testnet/tx/b6f95a6d8201676d13d5b15d0b98dd15cb5fa3906fe9db909bbcdc0048e50669) |

`stellar contract build` gives the same bytes as the deployed contracts. SHA-256: `5a9cad24…8c3ecb10` (vibedock) and
`598be60b…9e01e86ce` (till).

### Stellar features it leans on

- **One approval does everything.** The till takes the XLM, opens the player's test dollar line, issues the dollars and opens the pass
  in one transaction. Cashing out is one as well. The till issues dollars only for XLM it holds, so every one can be paid out.
- **One transaction, two signers.** The wallet approves the payment and the browser key accepts the pass, together.
- **Contract events are the database.** The dashboard, the [open numbers](https://vibedock-games.vercel.app/#/numbers) and the CSV are read from them.
- **Listings are read straight from the ledger**, 200 games in one request, with no server in between.

To deploy your own: `scripts/deploy.sh`, then `scripts/seed.sh`, then `site/scripts/bindings.sh`.

## What it does not do yet

- **Playtime is not proof of a human.** The site measures it and the player signs it. A player who cheats can only
  redirect their own $5, never anyone else's, and a maker who plays their own game loses the fee. That stops being enough if
  passes are ever given away for real money.
- **Without a wallet, the account is a key in the browser.** That is fine for test money and wrong for real money.
- **The owner check is done by the site, not by the contract.** It works once a game's kit names its owner, and somebody who copies a
  game can delete that line. No website can stop that. We make the honest way pay better.
- **The dollar is ours and the rate is fixed.** 4 test XLM is $1. On mainnet the contract would hold USDC, and there would be no till.
- **It is built for hundreds of games, not millions.** The browser reads the whole list, and testnet keeps events for about a week.
  Beyond that it needs an indexer.
- **New shares also apply to passes that are not settled yet.** Teammates have to trust the owner on that.
- **The three launch games are not yet updated with the kit online**, so for now they are counted while they have focus.
- **The contracts have not been audited.**
- A game without the kit is counted while its window has focus, which is less exact.

## What was made for this hackathon

Everything in this repository. The three launch games, [Skywake](https://skywake.pages.dev),
[Jungle Sniper](https://jungle-sniper.pages.dev) and [Emberwing](https://emberwing-9pe.pages.dev), are earlier work by the same
author and live in their own repositories. Only their VibeDock kit hook is new.

## Licence

[MIT](LICENSE), by Bapi Mondal. Other people's work used here is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
