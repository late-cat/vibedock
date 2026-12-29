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
XLM_PER_DOLLAR=${XLM_PER_DOLLAR:-4}
NET=(--network testnet)
S() { stellar --quiet "$@"; }

stellar contract build >/dev/null 2>&1
admin=$(S keys public-key "$ADMIN")
asset="$CODE:$admin"
token=$(S contract asset deploy --asset "$asset" --source "$ADMIN" "${NET[@]}" 2>/dev/null || S contract id asset --asset "$asset" "${NET[@]}")
wasm=target/wasm32v1-none/release
app=$(S contract deploy --wasm $wasm/playsplit.wasm --source "$ADMIN" "${NET[@]}" -- --admin "$admin" --token "$token" --price "$PRICE" --fee_bps "$FEE_BPS")
xlm=$(S contract id asset --asset native "${NET[@]}")
till=$(S contract deploy --wasm $wasm/till.wasm --source "$ADMIN" "${NET[@]}" -- --terms "{\"app\":\"$app\",\"dollar\":\"$token\",\"xlm\":\"$xlm\",\"price\":\"$PRICE\",\"xlm_per_dollar\":\"$XLM_PER_DOLLAR\"}")
current=$(S contract invoke --id "$token" --source "$ADMIN" "${NET[@]}" --send=no -- admin | tr -d '"')
if [ "$current" = "$admin" ]; then
  S contract invoke --id "$token" --source "$ADMIN" "${NET[@]}" --send=yes -- set_admin --new_admin "$till" >/dev/null
else
  echo "warning: the test dollar already belongs to $current, so this till cannot issue it. Use a new CODE." >&2
fi
mkdir -p site/src
printf '{\n  "network": "testnet",\n  "app": "%s",\n  "till": "%s",\n  "token": "%s",\n  "asset": "%s",\n  "admin": "%s",\n  "passXlm": %s\n}\n' "$app" "$till" "$token" "$asset" "$admin" "$((PRICE * XLM_PER_DOLLAR / 10000000))" | tee site/src/deployment.json
