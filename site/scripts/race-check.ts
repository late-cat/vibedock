// Two makers publish in the same second. Both must end up listed.
import assert from 'node:assert/strict';
import { Account, listGames } from '../src/chain';

const makers = [Account.create(), Account.create()];
await Promise.all(makers.map(m => m.ready()));
await Promise.all(makers.map(m => m.publish({ title: 'Race check', url: 'https://example.com/', about: 'Made by the automated check.', cover: '', source: '', royaltyBps: 0, splits: [{ to: m.address, bps: 10_000 }] })));
const games = await listGames();
for (const m of makers) {
  const mine = games.filter(g => g.owner === m.address);
  assert.equal(mine.length, 1);
  await m.setOpen(mine[0], false);
}
console.log('all good');
