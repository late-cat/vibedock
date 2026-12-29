// The remix on testnet: one pass spent on it, and what reached the original.
import assert from 'node:assert/strict';
import { Account, listGames, readEarned, readPayouts, txUrl } from '../src/chain';
import { payLine } from '../src/lineage';

const games = await listGames();
const remix = games.find(g => g.open && g.parent && games.find(o => o.id === g.parent!.game)?.open);
if (!remix) { console.log('skipped: no remix is published right now'); process.exit(0); }
const original = games.find(g => g.id === remix.parent!.game)!;
const player = Account.create();
await Account.buyPass(player, player);
await new Promise(r => setTimeout(r, 9_000));
await player.logPlay(remix.id, 2);
const before = await readEarned(remix.owner);
const tx = await player.settle();
console.log(`settled  ${txUrl(tx)}`);
const [kept, royalty] = payLine(remix, 47_500_000n, games).map(s => s.keeps);
assert.equal(await readEarned(remix.owner) - before, kept);
await new Promise(r => setTimeout(r, 3_000));
const up = (await readPayouts()).filter(p => p.tx === tx && p.from === remix.id);
assert.deepEqual(up.map(p => [p.game, p.amount]), [[original.id, royalty]]);
console.log(`${remix.title} kept $${Number(kept) / 1e7}, ${original.title} got $${Number(royalty) / 1e7}`);
// terms that are not the ones asked for are refused
const listing = { ...remix, title: 'Remix check', splits: [{ to: player.address, bps: 10_000 }] };
await assert.rejects(player.publish(listing, { game: original.id, bps: 1 }), /changed its royalty/);
await assert.rejects(player.publish(listing, { game: 1, bps: 1_000 }), /not open to remixes/);
console.log('all good');
