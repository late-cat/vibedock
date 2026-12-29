#!/usr/bin/env bash
# Lists the three launch games on the deployed contract. Run once after deploy.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
app=$(sed -n 's/.*"app": "\(.*\)".*/\1/p' site/src/deployment.json)
COVERS=${COVERS:-https://playsplit-beige.vercel.app/covers}
key() { stellar --quiet keys public-key "$1"; }
creator=$(key playsplit-creator); artist=$(key playsplit-artist); sound=$(key playsplit-sound)
list() { # title url cover about splits
  stellar --quiet contract invoke --id "$app" --source playsplit-creator --network testnet --send=yes -- publish \
    --owner "$creator" --title "$1" --url "$2" --cover "$COVERS/$3" --about "$4" --splits "$5"
}
all="[{\"to\":\"$creator\",\"bps\":10000}]"
team="[{\"to\":\"$creator\",\"bps\":7000},{\"to\":\"$artist\",\"bps\":2000},{\"to\":\"$sound\",\"bps\":1000}]"
list "Skywake" https://skywake.pages.dev/ skywake.jpg "Ride an electric hydrofoil across three bays, carving through arches and dodging buoys, boats and ice." "$all"
list "Jungle Sniper" https://jungle-sniper.pages.dev/ jungle-sniper.jpg "Five jungle hunts from dawn to midnight. Read the wind, hold your breath, and make one shot count." "$team"
list "Emberwing" https://emberwing-9pe.pages.dev/ emberwing.jpg "Ride a dragon over three fortress cities. Dive past the flak, breathe fire and bring the walls down." "$all"
