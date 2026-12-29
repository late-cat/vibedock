#!/usr/bin/env bash
# Lists the launch games on the deployed contract. Run once after deploy.sh. Orbit Hop and its remix Night Shift are published
# on the site by their owner, whose address their kit names.
set -euo pipefail
cd "$(dirname "$0")/.."
app=$(sed -n 's/.*"app": "\(.*\)".*/\1/p' site/src/deployment.json)
COVERS=${COVERS:-https://vibedock-games.vercel.app/covers}
key() { stellar --quiet keys public-key "$1"; }
creator=$(key vibedock-creator); artist=$(key vibedock-artist); sound=$(key vibedock-sound)
list() { # who title url cover about splits source royalty_bps origin
  local listing
  listing=$(TITLE=$2 URL=$3 COVER=$4 ABOUT=$5 SPLITS=$6 SOURCE=$7 ROYALTY=$8 node -p 'const e = process.env;
    JSON.stringify({ title: e.TITLE, url: e.URL, cover: e.COVER, about: e.ABOUT, splits: JSON.parse(e.SPLITS), source: e.SOURCE, royalty_bps: +e.ROYALTY })')
  stellar --quiet contract invoke --id "$app" --source "$1" --network testnet --send=yes -- publish \
    --owner "$(key "$1")" --listing "$listing" --origin "$9"
}
solo() { echo "[{\"to\":\"$1\",\"bps\":10000}]"; }
team="[{\"to\":\"$creator\",\"bps\":7000},{\"to\":\"$artist\",\"bps\":2000},{\"to\":\"$sound\",\"bps\":1000}]"
list vibedock-creator "Skywake" https://skywake.pages.dev/ "$COVERS/skywake.jpg" "Ride an electric hydrofoil across three bays, carving through arches and dodging buoys, boats and ice." "$(solo "$creator")" "" 0 '"Original"'
list vibedock-creator "Jungle Sniper" https://jungle-sniper.pages.dev/ "$COVERS/jungle-sniper.jpg" "Five jungle hunts from dawn to midnight. Read the wind, hold your breath, and make one shot count." "$team" "" 0 '"Original"'
list vibedock-creator "Emberwing" https://emberwing-9pe.pages.dev/ "$COVERS/emberwing.jpg" "Ride a dragon over three fortress cities. Dive past the flak, breathe fire and bring the walls down." "$(solo "$creator")" "" 0 '"Original"'
