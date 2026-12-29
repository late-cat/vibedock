import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explain, isAddress, type Game, type Payout } from '../src/chain';
import { clipUrl, coverUrl, dollars, duration, repoOf, safeUrl } from '../src/format';
import { claimOf, readKit } from '../src/kit';
import { readFileSync } from 'node:fs';
import { listingFrom } from '../src/github';
import { ancestors, canRemix, payLine } from '../src/lineage';
import { shelve, type Kind, type Sort } from '../src/shelf';
import { gameStats, makerStats, payoutsCsv, playerPasses, totals } from '../src/stats';
import { splitPass } from '../src/split';
import { Keypair } from '@stellar/stellar-sdk';
import { provesAddress, walletError, WalletError } from '../src/wallets';

test('a pass is shared by time and every unit is accounted for', () => {
  const { shares, fee } = splitPass(50_000_000n, 500, new Map([[1, 6], [2, 2]]));
  assert.deepEqual(shares.map(s => s.amount), [35_625_000n, 11_875_000n]);
  assert.equal(fee, 2_500_000n);
  for (const seconds of [[1, 1, 1], [7, 11, 13], [1, 99_999, 3]]) {
    const r = splitPass(50_000_001n, 333, new Map(seconds.map((s, i) => [i + 1, s])));
    assert.equal(r.shares.reduce((n, s) => n + s.amount, r.fee), 50_000_001n);
  }
  assert.deepEqual(splitPass(50_000_000n, 500, new Map([[1, 0]])).shares, []);
});

test('only https links from other sites are opened', () => {
  assert.equal(safeUrl('https://example.com/game'), 'https://example.com/game');
  for (const bad of ['http://example.com', 'javascript:alert(1)', 'data:text/html,x', 'nonsense']) assert.equal(safeUrl(bad), null);
});

test('clips exist only for the launch covers', () => {
  assert.equal(clipUrl('https://vibedock-games.vercel.app/covers/skywake.jpg'), '/covers/skywake.mp4');
  assert.equal(clipUrl('https://example.com/covers/skywake.jpg'), null);
  assert.equal(coverUrl('https://example.com/a.jpg'), 'https://example.com/a.jpg');
});

test('money and time read naturally', () => {
  assert.equal(dollars(47_500_000n), '$4.75');
  assert.equal(dollars(0n), '$0.00');
  assert.equal(duration(125), '2m 05s');
});

test('wallet and contract failures say what to do', () => {
  assert.equal(walletError({ code: -4, message: 'x' }).kind, 'cancelled');
  assert.equal(walletError(new Error('User declined access')).kind, 'cancelled');
  assert.equal(walletError(new WalletError('network', 'Switch it')).kind, 'network');
  assert.equal(walletError({}).message, 'The wallet did not answer. Please try again.');
  assert.match(explain(new Error('HostError: Error(Contract, #9)')), /more playtime than has really passed/);
  assert.match(explain(new Error('Failed to fetch')), /did not answer/);
});

test('a sign-in counts only when the named account signed that exact message', () => {
  const key = Keypair.random();
  const signature = Buffer.from(key.signMessage('hello')).toString('base64');
  assert.equal(provesAddress('hello', signature, key.publicKey()), true);
  assert.equal(provesAddress('hello!', signature, key.publicKey()), false);
  assert.equal(provesAddress('hello', signature, Keypair.random().publicKey()), false);
  assert.equal(provesAddress('hello', 'not base64 %', key.publicKey()), false);
});

test('only a real address can be given a share', () => {
  const good = Keypair.random().publicKey();
  assert.equal(isAddress(good), true);
  assert.equal(isAddress(good.slice(0, -1) + (good.endsWith('A') ? 'B' : 'A')), false);
  assert.equal(isAddress(Keypair.random().secret()), false);
});

test('a game that names its owner cannot be claimed by another listing', () => {
  const say = (owner?: unknown) => readKit({ source: 'vibedock-kit', version: 2, playing: true, owner });
  assert.equal(claimOf('GMAKER', say('GMAKER')), 'verified');
  assert.equal(claimOf('GTHIEF', say('GMAKER')), 'taken');
  assert.equal(claimOf('GMAKER', say()), 'unclaimed');
  assert.equal(claimOf('GMAKER', say({ not: 'text' })), 'unclaimed');
  assert.equal(claimOf('GMAKER', null), 'unclaimed');
  assert.equal(readKit({ source: 'something else', playing: true }), null);
  assert.equal(readKit('vibedock-kit'), null);
});

test('a maker sees real totals and gets a spreadsheet that runs no formulas', () => {
  const game = { id: 1, title: '=SUM(1,2)', owner: 'A', parent: null, splits: [{ to: 'A', bps: 7_000 }, { to: 'B', bps: 3_000 }] } as Game;
  const row = (player: string): Payout => ({ game: 1, player, seconds: 60, amount: 47_500_000n, tx: 'abc', at: '2026-12-29T00:00:00Z' });
  const rows = [row('P'), row('P'), row('Q'), { ...row('Q'), game: 2 }];
  assert.deepEqual(gameStats(rows, 1), { passes: 3, players: 2, seconds: 180, fromPlay: 142_500_000n, royalties: 0n, paidUp: 0n, earned: 142_500_000n });
  const lines = payoutsCsv(rows, [game], 'B').trim().split('\r\n');
  assert.equal(lines.length, 4);
  assert.equal(lines[1], `2026-12-29T00:00:00Z,"'=SUM(1,2)",play,60,4.7500000,30,1.4250000,P,abc`);
});

const made = (id: number, parent: Game['parent'], royaltyBps = 1_000) => ({ id, title: `Game ${id}`, owner: `G${id}`, open: true, hidden: false, parent, royaltyBps, splits: [{ to: `G${id}`, bps: 10_000 }] }) as unknown as Game;

test('a remix pays its whole line exactly as the contract does', () => {
  const games = [made(1, null, 2_000), made(2, { game: 1, bps: 2_000 }, 5_000), made(3, { game: 2, bps: 5_000 })];
  // the same numbers as a_remix_pays_its_whole_line in the contract's tests
  assert.deepEqual(payLine(games[2], 47_500_000n, games), [{ game: 3, keeps: 23_750_000n }, { game: 2, keeps: 19_000_000n }, { game: 1, keeps: 4_750_000n }]);
  assert.deepEqual(payLine(games[0], 5n, games), [{ game: 1, keeps: 5n }]);
  assert.deepEqual(ancestors(games[2], games).map(g => g.id), [2, 1]);
  assert.deepEqual(games.map(g => canRemix(g, games)), [true, true, false]);
});

test('a copy earns nothing as a new game, and earns as a remix', () => {
  const kit = readKit({ source: 'vibedock-kit', playing: true, owner: 'GMAKER' });
  assert.equal(claimOf('GCOPIER', kit), 'taken');
  assert.equal(claimOf('GCOPIER', kit, ['GMAKER']), 'remix');
  assert.equal(claimOf('GCOPIER', kit, ['GOTHER']), 'taken');
});

test('royalties are counted once on each side', () => {
  const games = [made(1, null), made(2, { game: 1, bps: 2_000 })];
  const base = { tx: 't', at: '2026-12-29T00:00:00Z' };
  const rows: Payout[] = [{ ...base, game: 2, player: 'P', seconds: 9, amount: 47_500_000n }, { ...base, game: 1, from: 2, player: '', seconds: 0, amount: 9_500_000n }];
  assert.equal(gameStats(rows, 1).earned, 9_500_000n);
  assert.equal(gameStats(rows, 2).earned, 38_000_000n);
  assert.deepEqual(totals(rows), { passes: 1, players: 1, seconds: 9, paid: 47_500_000n, royalties: 9_500_000n });
  assert.match(payoutsCsv(rows, games, 'G2'), /Game 2,royalty paid,0,-0.95,100,-0.95,/);
});

test('a listing can start from a GitHub repository', () => {
  assert.equal(repoOf('https://github.com/late-cat/vibedock/tree/main'), 'late-cat/vibedock');
  assert.equal(repoOf('github.com/a/b.git'), 'a/b');
  assert.equal(repoOf('https://evil.com/github.com/a/b'), null);
  const repo = { name: 'orbit-hop', description: null, homepage: '', has_pages: true, html_url: 'https://github.com/Me/orbit-hop', owner: { login: 'Me' } };
  assert.deepEqual(listingFrom(repo), { title: 'Orbit hop', about: '', url: 'https://me.github.io/orbit-hop/', source: 'https://github.com/Me/orbit-hop' });
});

test('the example games ship the same kit as the site', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.equal(read('../../docs/games/kit.js'), read('../public/kit.js'));
});

test('a shelf of many games can be searched, filtered and ordered', () => {
  const make = (id: number, title: string, more: Partial<Game> = {}) => ({ id, title, about: '', owner: `G${id}`, royaltyBps: 0, parent: null, ...more }) as Game;
  const games = [make(1, 'Sky Race'), make(2, 'Moon Race', { royaltyBps: 500 }), make(3, 'Night Chess', { parent: { game: 2, bps: 500 } })];
  const ids = (text: string, kind: Kind, sort: Sort) => shelve(games, { text, kind, sort }, new Map([[3, 90], [2, 10]])).map(g => g.id);
  assert.deepEqual(ids('', 'all', 'played'), [3, 2, 1]);
  assert.deepEqual(ids('', 'all', 'new'), [3, 2, 1]);
  assert.deepEqual(ids('race  MOON', 'all', 'new'), [2]);
  assert.deepEqual(ids('', 'open', 'played'), [2]);
  assert.deepEqual(ids('', 'remixes', 'played'), [3]);
  assert.deepEqual(ids('zebra', 'all', 'played'), []);
});

test('a maker sees their own part of all their games, day by day', () => {
  const now = Date.parse('2026-12-29T12:00:00Z');
  const game = (id: number, bps: number) => ({ id, splits: [{ to: 'ME', bps }, { to: 'YOU', bps: 10_000 - bps }] }) as Game;
  const paid = (game: number, amount: bigint, at: string, more: Partial<Payout> = {}): Payout => ({ game, player: 'P', seconds: 10, amount, tx: 't', at, ...more });
  const rows = [paid(1, 1_000n, '2026-12-29T01:00:00Z'), paid(2, 1_000n, '2026-12-28T01:00:00Z', { player: 'Q' }), paid(1, 200n, '2026-12-28T01:00:00Z', { from: 2, player: '', seconds: 0 })];
  const s = makerStats(rows, [game(1, 5_000), game(2, 10_000)], 'ME', now);
  // half of game 1, all of game 2, and the royalty moves 200 from the second to the first
  assert.equal(s.total, 500n + 1_000n - 200n + 100n);
  assert.deepEqual(s.days.slice(-2).map(d => d.amount), [900n, 500n]);
  assert.deepEqual([s.players, s.seconds, s.days.length], [2, 20, 7]);
});

test('a player sees each pass they settled once, with every game on it', () => {
  const row = (tx: string, game: number, seconds: number, more: Partial<Payout> = {}): Payout => ({ game, player: 'P', seconds, amount: BigInt(seconds), tx, at: '2026-12-29T00:00:00Z', ...more });
  const passes = playerPasses([row('new', 5, 10), row('new', 4, 0, { from: 5, player: '' }), row('new', 1, 30), row('other', 1, 9, { player: 'Q' }), row('old', 2, 5)], 'P');
  assert.deepEqual(passes.map(p => [p.tx, p.shares.map(s => s.game)]), [['new', [1, 5]], ['old', [2]]]);
  assert.deepEqual(playerPasses([row('x', 1, 1, { player: '' })], ''), []);
});
