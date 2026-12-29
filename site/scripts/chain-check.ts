// One real pass on testnet, from nothing: new player, free pass, two games, settle, and what everyone was paid.
import assert from 'node:assert/strict';
import { Account, listGames, readEarned, readPass, readPayouts, txUrl } from '../src/chain';

const pause = (s: number) => new Promise(r => setTimeout(r, s * 1000));
const t0 = Date.now();
const say = (what: string, tx?: string) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  ${what}${tx ? '  ' + txUrl(tx) : ''}`);

const games = await listGames();
say(`${games.length} games: ${games.map(g => g.title).join(', ')}`);
const [a, b] = games;
const people = [...new Set([...a.splits, ...b.splits].map(s => s.to))];
const before = await Promise.all(people.map(readEarned));

const player = Account.create();
say('free pass opened', await Account.startFreePass(player, player));
await assert.rejects(player.logPlay(a.id, 9999), /more playtime than has really passed/);
say('claiming 9999 seconds was refused');
await pause(12);
say('6 s in ' + a.title, await player.logPlay(a.id, 6));
say('2 s in ' + b.title, await player.logPlay(b.id, 2));
assert.deepEqual([...(await readPass(player.address))!.plays], [[a.id, 6], [b.id, 2]]);
const settled = await player.settle();
say('settled', settled);
assert.equal(await readPass(player.address), null);
await assert.rejects(player.settle(), /no open pass/);
say('settling twice was refused');

const after = await Promise.all(people.map(readEarned));
const gained = after.reduce((sum, v, i) => sum + v - before[i], 0n);
assert.equal(gained, 47_500_000n, 'creators share $5 less the 5% fee');
await pause(3);
const paid = (await readPayouts()).filter(p => p.tx === settled);
assert.deepEqual(paid.map(p => [p.game, p.amount]).sort(), [[a.id, 35_625_000n], [b.id, 11_875_000n]]);
say(`creators earned $${Number(gained) / 1e7}: ${paid.map(p => `${p.game}: $${Number(p.amount) / 1e7}`).join(', ')}`);

const creator = Account.create();
say('a new creator published a game', await creator.publish({
  title: 'Chain check', url: 'https://example.com/', about: 'Made by the automated check.', cover: '', splits: [{ to: creator.address, bps: 10_000 }],
}));
const mine = (await listGames()).findLast(g => g.owner === creator.address)!;
say('its maker closed it', await creator.setOpen(mine, false));
await assert.rejects(Account.startFreePass(player, player).then(() => player.logPlay(mine.id, 1)), /closed|minute/);
await assert.rejects(creator.withdraw(), /nothing to withdraw/);
console.log('all good');
