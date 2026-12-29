// An original and its remix on testnet: one pass played on the remix, and what reached the original.
import assert from 'node:assert/strict';
import { Account, listGames, readEarned, readPayouts, txUrl } from '../src/chain';
import { payLine } from '../src/lineage';

const [maker, remixer, player] = [Account.create(), Account.create(), Account.create()];
const listing = (who: Account, title: string, royaltyBps = 0) => ({ title, url: 'https://example.com/', about: 'Made by the automated check.', cover: '', source: '', royaltyBps, splits: [{ to: who.address, bps: 10_000 }] });
await Promise.all([maker.ready(), remixer.ready(), Account.buyPass(player, player)]);
await maker.publish(listing(maker, 'Original check', 2_000));
const original = (await listGames()).find(g => g.owner === maker.address)!;
// terms that are not the ones asked for are refused
await assert.rejects(remixer.publish(listing(remixer, 'Remix check'), { game: original.id, bps: 1 }), /changed its royalty/);
await assert.rejects(remixer.publish(listing(remixer, 'Remix check'), { game: 1, bps: 1_000 }), /not open to remixes/);
await remixer.publish(listing(remixer, 'Remix check'), { game: original.id, bps: 2_000 });
const games = await listGames();
const remix = games.find(g => g.owner === remixer.address)!;

await player.logPlay(remix.id, 6);
const tx = await player.settle();
console.log(`finished  ${txUrl(tx)}`);
// six seconds are one cent, less the 5% fee
const [kept, royalty] = payLine(remix, 95_000n, games).map(s => s.keeps);
assert.deepEqual([kept, royalty], [76_000n, 19_000n]);
assert.deepEqual([await readEarned(remixer.address), await readEarned(maker.address)], [kept, royalty]);
await new Promise(r => setTimeout(r, 3_000));
const up = (await readPayouts()).filter(p => p.tx === tx && p.from === remix.id);
assert.deepEqual(up.map(p => [p.game, p.amount]), [[original.id, royalty]]);
await Promise.all([maker.setOpen(original, false), remixer.setOpen(remix, false)]);
console.log('all good');
