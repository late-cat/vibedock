// One real pass on testnet, from nothing: new player, pass, two games, settle, and what everyone was paid.
import assert from 'node:assert/strict';
import { Account, listGames, readPass, readPayouts, txUrl } from '../src/chain';

const pause = (s: number) => new Promise(r => setTimeout(r, s * 1000));
const t0 = Date.now();
const say = (what: string, tx?: string) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  ${what}${tx ? '  ' + txUrl(tx) : ''}`);

const games = await listGames();
say(`${games.length} games: ${games.map(g => g.title).join(', ')}`);
const [a, b] = games;

const player = Account.create();
say('pass opened', await Account.buyPass(player, player));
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

await pause(3);
const paid = (await readPayouts()).filter(p => p.tx === settled);
assert.deepEqual(paid.map(p => [p.game, p.amount]).sort(), [[a.id, 35_625_000n], [b.id, 11_875_000n]]);
say(`$4.75 of $5 reached the games, less the 5% fee: ${paid.map(p => `${p.game}: $${Number(p.amount) / 1e7}`).join(', ')}`);

console.log('all good');
