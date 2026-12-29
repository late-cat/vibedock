#!/usr/bin/env bash
# Puts Playsplit on Stellar testnet and writes the addresses to site/src/deployment.json.
# Needs stellar CLI 30+, Rust with the wasm32v1-none target, and a funded testnet identity:
#   stellar keys generate playsplit-admin --network testnet --fund
set -euo pipefail
cd "$(dirname "$0")/.."
ADMIN=${ADMIN:-playsplit-admin}
CODE=${CODE:-tUSD}            # a new code is needed for each deployment by the same ADMIN
PRICE=${PRICE:-50000000}     # 5 test dollars (7 decimals)
FEE_BPS=${FEE_BPS:-500}      # 5%
NET=(--network testnet)
S() { stellar --quiet "$@"; }

stellar contract build >/dev/null 2>&1
admin=$(S keys public-key "$ADMIN")
asset="$CODE:$admin"
token=$(S contract asset deploy --asset "$asset" --source "$ADMIN" "${NET[@]}" 2>/dev/null || S contract id asset --asset "$asset" "${NET[@]}")
wasm=target/wasm32v1-none/release
app=$(S contract deploy --wasm $wasm/playsplit.wasm --source "$ADMIN" "${NET[@]}" -- --admin "$admin" --token "$token" --price "$PRICE" --fee_bps "$FEE_BPS")
starter=$(S contract deploy --wasm $wasm/starter.wasm --source "$ADMIN" "${NET[@]}" -- --app "$app" --token "$token" --amount "$PRICE")
current=$(S contract invoke --id "$token" --source "$ADMIN" "${NET[@]}" --send=no -- admin | tr -d '"')
if [ "$current" = "$admin" ]; then
  S contract invoke --id "$token" --source "$ADMIN" "${NET[@]}" --send=yes -- set_admin --new_admin "$starter" >/dev/null
else
  echo "warning: the test dollar already belongs to $current, so this starter cannot mint. Use a new CODE." >&2
fi
mkdir -p site/src
printf '{\n  "network": "testnet",\n  "app": "%s",\n  "starter": "%s",\n  "token": "%s",\n  "asset": "%s",\n  "admin": "%s"\n}\n' "$app" "$starter" "$token" "$asset" "$admin" | tee site/src/deployment.json
