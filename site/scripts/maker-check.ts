// One maker with six games on testnet: publish, get played, read the books, take the XLM out, unpublish.
import assert from 'node:assert/strict';
import { Account, listGames, readEarned, readHoldings, readPayouts, txUrl } from '../src/chain';
import { gameStats, makerStats } from '../src/stats';

const maker = Account.create(), players = [Account.create(), Account.create()];
const listing = (n: number) => ({ title: `Maker check ${n}`, url: 'https://example.com/', about: 'Made by the automated check.', cover: '', source: '', royaltyBps: 0, splits: [{ to: maker.address, bps: 10_000 }] });
await Promise.all([maker.ready(), ...players.map(p => Account.buyPass(p, p))]);
for (let n = 1; n <= 6; n++) await maker.publish(listing(n));
const mine = (await listGames()).filter(g => g.owner === maker.address);
assert.deepEqual(mine.map(g => g.title), [1, 2, 3, 4, 5, 6].map(n => `Maker check ${n}`));
console.log('six games published');

try {
  // the first player opens three of them, the second only one
  await Promise.all([
    (async () => { for (const [g, s] of [[mine[0], 5], [mine[1], 3], [mine[2], 2]] as const) await players[0].logPlay(g.id, s); await players[0].settle(); })(),
    (async () => { await players[1].logPlay(mine[0].id, 8); await players[1].settle(); })(),
  ]);
  await new Promise(r => setTimeout(r, 4_000));
  const rows = (await readPayouts()).filter(p => mine.some(g => g.id === p.game));
  // ten seconds leave a pool of 158,333 units: parts round down, and the last game takes the unit left over
  assert.deepEqual(mine.map(g => gameStats(rows, g.id).earned), [205_833n, 47_499n, 31_668n, 0n, 0n, 0n]);
  const week = makerStats(rows, mine, maker.address);
  assert.deepEqual([week.total, week.players, week.seconds], [285_000n, 2, 18]);
  assert.equal(await readEarned(maker.address), 285_000n);

  const xlm = async () => Number((await readHoldings(maker.address))!.xlm);
  const before = await xlm();
  console.log(`cashed out  ${txUrl(await maker.withdraw())}`);
  const got = await xlm() - before;
  assert.ok(got > 0 && got <= 0.114, `$0.0285 is 0.114 XLM less the network fee, got ${got}`);
  assert.equal(await readEarned(maker.address), 0n);
  await assert.rejects(maker.withdraw(), /nothing to withdraw/);
} finally {
  // whatever went wrong, no test listing stays on the home page
  for (const g of mine) await maker.setOpen(g, false);
}
assert.ok((await listGames()).filter(g => g.owner === maker.address).every(g => !g.open));
await Account.buyPass(players[0], players[0]);
await new Promise(r => setTimeout(r, 7_000));
await assert.rejects(players[0].logPlay(mine[0].id, 1), /closed/);
console.log('all six unpublished, and they take no more playtime');
console.log('all good');
