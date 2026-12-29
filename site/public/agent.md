# Publish a web game on VibeDock

You are helping a game's maker publish it on VibeDock, where players pay a game by the minute, only
while they play it. You prepare everything. The maker checks it and presses Publish. Never ask for, read or store a secret key.

`HOST` below is the site you fetched this file from.

## 1. Add the kit

One line in the head of the game's page, right after the title. Nothing about the game itself has to change:

```html
<script src="HOST/kit.js" data-owner="G..." data-only></script>
```

- `data-owner` is required: the maker's public address, the one that will press Publish. A game that names nobody earns
  nothing, so nobody can earn from a link they merely pasted. Ask the maker for it. It is shown under **Who gets paid** on
  `HOST/#/publish`, starts with `G` and is safe to share. Never put in any other address.
- `data-only` makes the game run only on VibeDock. Opened at its own address it does not load, and people see a card that
  brings them to its listing. Leave the word out if the maker wants the game to stay free elsewhere. It still runs on
  localhost. Tell the maker which one you chose.
- Deploy the game with the line before the maker publishes: the site checks.

Without more, time counts while the game is visible and in use, menus too. It is fairer to players to say when they are
really playing. Do this when it takes a line or two, after the game's state exists:

```html
<script>
  VibeDock.init({ isPlaying: () => /* true only while the player is in control */ game.state === 'playing' });
</script>
```

- Find how the game marks menu, loading, paused, playing and finished. `isPlaying` must be true only for playing.
- Inside a module, call `window.VibeDock?.init(...)`.
- The kit already ignores hidden tabs and players who touched nothing for a minute. Do not add your own timer.
- Do not report playtime that did not happen. Players see the meter while they play.
- If the game's own security policy blocks scripts from other sites, copy `HOST/kit.js` next to the game and load that.

### If this is a remix

A remix is a game built from another game on VibeDock. Its original earns a royalty from it, set by the original's owner
and paid by the contract. If the maker asked you to remix game `N`:

1. Open `HOST/#/remix/N` for its royalty and its code. Check that the code's licence allows a remix, and keep its credits.
2. Change it enough to be worth playing. Give it its own title and cover.
3. Replace the owner's address in the kit's tag with the remix maker's own address. The original is paid by the contract, not by this line.
4. Add `remix=N` to the link in step 4 below.

If you find that the game you were given already has a VibeDock kit naming somebody else, tell the maker. It earns nothing
until it names them. If it is a copy of somebody's game, the honest way is to publish it as a remix, as above.

## 2. Make sure it can be framed

VibeDock shows the game inside its page. The game must be served over https, and its host must not send
`X-Frame-Options`, or a `Content-Security-Policy` with a `frame-ancestors` that leaves VibeDock out.

Check with `curl -sI GAME_URL`. If the maker has not deployed the game yet, ask them to do it, or do it if they tell you to.

## 3. Prepare the listing

| Field | Rule |
| --- | --- |
| `title` | Up to 64 bytes |
| `url` | The https address of the deployed game, up to 256 bytes |
| `about` | One or two plain sentences, up to 280 bytes |
| `cover` | Optional https address of a wide screenshot, up to 256 bytes |
| `source` | Optional https address of the code, for people who want to remix it |
| `royalty` | Optional, 0 to 50. The percent of a remix's earnings that comes back to this game. 0 keeps it closed to remixes |
| `remix` | Only for a remix: the number of the game it came from |
| `team` | Optional, up to three teammates as `ADDRESS:PERCENT`, separated by commas. The maker gets the rest |

Ask the maker who shares the earnings. Never invent an address and never add your own.

## 4. Hand it over

Build this link, with every value URL-encoded, and give it to the maker:

```
HOST/#/publish?title=...&url=...&about=...&cover=...&team=G...:20,G...:10&source=...&royalty=10&remix=N
```

It opens the publishing page with everything filled in. Tell them what you put in each field and who gets which share, and
ask them to use **Run my game** on that page, check the listing and press Publish. The game is then on the home page and earning, with no approval step.
