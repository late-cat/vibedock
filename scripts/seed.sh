#!/usr/bin/env bash
# Lists the launch games on the deployed contract, then one open game and a remix of it. Run once after deploy.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
app=$(sed -n 's/.*"app": "\(.*\)".*/\1/p' site/src/deployment.json)
COVERS=${COVERS:-https://playsplit-beige.vercel.app/covers}
OPEN=${OPEN:-https://late-cat.github.io/playsplit/games}
CODE=https://github.com/late-cat/playsplit/tree/main/docs/games
key() { stellar --quiet keys public-key "$1"; }
creator=$(key playsplit-creator); artist=$(key playsplit-artist); sound=$(key playsplit-sound)
list() { # who title url cover about splits source royalty_bps origin
  local listing
  listing=$(TITLE=$2 URL=$3 COVER=$4 ABOUT=$5 SPLITS=$6 SOURCE=$7 ROYALTY=$8 node -p 'const e = process.env;
    JSON.stringify({ title: e.TITLE, url: e.URL, cover: e.COVER, about: e.ABOUT, splits: JSON.parse(e.SPLITS), source: e.SOURCE, royalty_bps: +e.ROYALTY })')
  stellar --quiet contract invoke --id "$app" --source "$1" --network testnet --send=yes -- publish \
    --owner "$(key "$1")" --listing "$listing" --origin "$9"
}
solo() { echo "[{\"to\":\"$1\",\"bps\":10000}]"; }
team="[{\"to\":\"$creator\",\"bps\":7000},{\"to\":\"$artist\",\"bps\":2000},{\"to\":\"$sound\",\"bps\":1000}]"
list playsplit-creator "Skywake" https://skywake.pages.dev/ "$COVERS/skywake.jpg" "Ride an electric hydrofoil across three bays, carving through arches and dodging buoys, boats and ice." "$(solo "$creator")" "" 0 '"Original"'
list playsplit-creator "Jungle Sniper" https://jungle-sniper.pages.dev/ "$COVERS/jungle-sniper.jpg" "Five jungle hunts from dawn to midnight. Read the wind, hold your breath, and make one shot count." "$team" "" 0 '"Original"'
list playsplit-creator "Emberwing" https://emberwing-9pe.pages.dev/ "$COVERS/emberwing.jpg" "Ride a dragon over three fortress cities. Dive past the flak, breathe fire and bring the walls down." "$(solo "$creator")" "" 0 '"Original"'
original=$(list playsplit-creator "Orbit Hop" "$OPEN/orbit-hop/" "$OPEN/orbit-hop/cover.svg" "Leap from planet to planet with one button. One small file, free to remix." "$(solo "$creator")" "$CODE/orbit-hop" 2000 '"Original"')
list playsplit-artist "Night Shift" "$OPEN/night-shift/" "$OPEN/night-shift/cover.svg" "Orbit Hop after dark. The planets drift now, and the ship is quicker." "$(solo "$artist")" "$CODE/night-shift" 1000 "{\"RemixOf\":{\"game\":$original,\"bps\":2000}}"
