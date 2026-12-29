#!/usr/bin/env bash
# Puts the picture store on Stellar testnet and writes its address to site/src/deployment.json. It knows nothing of the other
# contracts, so it can be added or replaced by itself.
set -euo pipefail
cd "$(dirname "$0")/.."
stellar contract build --package covers >/dev/null 2>&1
covers=$(stellar --quiet contract deploy --wasm target/wasm32v1-none/release/covers.wasm --source "${ADMIN:-vibedock-admin}" --network testnet)
COVERS=$covers node -e 'const fs = require("fs"), f = "site/src/deployment.json"; fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f)), covers: process.env.COVERS }, null, 2) + "\n")'
echo "$covers"
