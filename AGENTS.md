# Working in this repository

To publish a game **on** Playsplit, read `site/public/agent.md` instead. This file is for changing Playsplit itself.

- Contracts: Rust with `soroban-sdk`. Run `cargo test` after any change. Money rules live in `settle`; a change there needs a test
  showing that what goes in equals what comes out.
- A changed contract has to be deployed again (`CODE=<new code> scripts/deploy.sh`, `scripts/seed.sh`), and its client rebuilt
  (`site/scripts/bindings.sh`). Never edit `site/src/contracts/` by hand.
- A remix's royalty is fixed when it is published. Nothing may change it afterwards. The largest pass must still settle in one
  transaction: raise a limit only with `the_largest_pass_can_be_settled` passing.
- Site: `cd site && npm run build` checks types and builds, `npm test` is quick, `npm run test:chain` runs real passes on testnet.
- All Stellar calls belong in `site/src/chain.ts`. Pages never import the SDK.
- Amounts are whole numbers with 7 decimals (`bigint`). Do not turn them into floats before showing them.
- Testnet only. Do not add mainnet addresses, and never commit a secret key.
