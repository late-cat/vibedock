# Publish a web game on Playsplit

You are helping a game's maker publish it on Playsplit, where a player's pass pays the games they actually play, split by
time. You prepare everything. The maker checks it and presses Publish. Never ask for, read or store a secret key.

`HOST` below is the site you fetched this file from.

## 1. Add the kit

The kit tells Playsplit when somebody is really playing. It does nothing when the game is opened anywhere else.

Copy `HOST/kit.js` into the game's own static files, load it in the game's page, and connect it to the game's own state:

```html
<script src="/kit.js"></script>
<script>
  Playsplit.init({
    owner: 'G...', // the maker's public address, the one that will press Publish
    isPlaying: () => /* true only while the player is in control */ game.state === 'playing',
  });
</script>
```

- Find how the game marks menu, loading, paused, playing and finished. `isPlaying` must be true only for playing.
- Ask the maker for their public address, shown under **Who gets paid** on `HOST/#/publish`. It starts with `G` and is safe to share. Once the
  game names its owner, Playsplit stops counting playtime for a listing of it made by anybody else. If you do not have the
  address yet, leave `owner` out and say so.
- In a module-based game, load `kit.js` with a plain script tag before the module and call `window.Playsplit?.init(...)`
  after the game's state exists.
- The kit already ignores hidden tabs and players who touched nothing for a minute. Do not add your own timer.
- Do not report playtime that did not happen. It only spends the player's own money, and players can see their split.

### If this is a remix

A remix is a game built from another game on Playsplit. Its original earns a royalty from it, set by the original's owner
and paid by the contract. If the maker asked you to remix game `N`:

1. Open `HOST/#/remix/N` for its royalty and its code. Check that the code's licence allows a remix, and keep its credits.
2. Change it enough to be worth playing. Give it its own title and cover.
3. You may leave the `owner` in the kit as the original's. Playsplit accepts it because the original is being paid.
4. Add `remix=N` to the link in step 4 below.

If you find that the game you were given already has a Playsplit kit naming somebody else, tell the maker. Listed as a new
game it would earn nothing. Listed as a remix it earns.

## 2. Make sure it can be framed

Playsplit shows the game inside its page. The game must be served over https, and its host must not send
`X-Frame-Options`, or a `Content-Security-Policy` with a `frame-ancestors` that leaves Playsplit out.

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
