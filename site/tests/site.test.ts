import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allPasses, onTheWay, passesOf, playByDay, playedOn, popularity, visitsTo, visitStats } from '../src/activity';
import { explain, isAddress, type ChainEvent, type Game, type Payout } from '../src/chain';
import { clipUrl, coverUrl, dollars, duration, notAGame, repoOf, safeUrl } from '../src/format';
import { middle, pictureName, pictureRef } from '../src/cover';
import { claimOf, readKit } from '../src/kit';
import { readFileSync } from 'node:fs';
import { listingFrom } from '../src/github';
import { ancestors, canRemix, payLine } from '../src/lineage';
import { listingOf, shelve, type Kind, type Sort } from '../src/shelf';
import { gameStats, makerStats, payoutsCsv, totals } from '../src/stats';
import { lengthOf, splitPass } from '../src/split';
import { Keypair } from '@stellar/stellar-sdk';
import { provesAddress, walletError, WalletError } from '../src/wallets';

const TERMS = { paid: 50_000_000n, perMinute: 1_000_000n, feeBps: 500 };

test('a pass is charged for its minutes, and every unit is accounted for', () => {
  const ten = splitPass(TERMS, new Map([[1, 360], [2, 240]]));
  assert.deepEqual([ten.shares.map(s => s.amount), ten.fee, ten.used, ten.refund], [[5_700_000n, 3_800_000n], 500_000n, 10_000_000n, 40_000_000n]);
  // what somebody who plays for 45 seconds is charged: seven and a half cents
  assert.equal(splitPass(TERMS, new Map([[1, 45]])).used, 750_000n);
  for (const seconds of [[1, 1, 1], [7, 11, 13], [1, 2_990, 3], [5_000, 1, 1]]) {
    const r = splitPass({ ...TERMS, feeBps: 333 }, new Map(seconds.map((s, i) => [i + 1, s])));
    assert.equal(r.shares.reduce((n, s) => n + s.amount, r.fee + r.refund), TERMS.paid);
    assert.ok(r.refund >= 0n);
  }
  const none = splitPass(TERMS, new Map([[1, 0]]));
  assert.deepEqual([none.shares, none.refund], [[], TERMS.paid]);
  assert.equal(lengthOf(TERMS), 3_000);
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
  assert.equal(claimOf('GMAKER', say()), 'unproven');
  assert.equal(claimOf('GMAKER', say({ not: 'text' })), 'unproven');
  assert.equal(claimOf('GMAKER', null), 'unproven');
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

test('only the account a game names can earn from it, remix or not', () => {
  const kit = readKit({ source: 'vibedock-kit', playing: true, owner: 'GMAKER' });
  assert.equal(claimOf('GMAKER', kit), 'verified');
  // pasting an original's own link and calling it a remix is still pasting somebody else's link
  assert.equal(claimOf('GCOPIER', kit), 'taken');
  assert.equal(claimOf(undefined, kit), 'taken');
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

const at = (minute: number) => ({ at: new Date(Date.parse('2026-12-29T00:00:00Z') + minute * 60_000).toISOString(), tx: `t${minute}` });
const story: ChainEvent[] = [
  { kind: 'opened', player: 'KEY', payer: 'WALLET', paid: 50_000_000n, ...at(0) },
  { kind: 'played', player: 'KEY', game: 1, seconds: 120, ...at(2) },
  { kind: 'played', player: 'KEY', game: 1, seconds: 120, ...at(4) },
  { kind: 'played', player: 'KEY', game: 2, seconds: 60, ...at(6) },
  { kind: 'paid', player: 'KEY', game: 1, seconds: 240, amount: 38_000_000n, ...at(7) },
  { kind: 'paid', player: 'KEY', game: 2, seconds: 60, amount: 9_500_000n, ...at(7) },
  { kind: 'settled', player: 'KEY', used: 47_500_000n, refund: 2_500_000n, ...at(7) },
  { kind: 'opened', player: 'OTHER', payer: 'WALLET', paid: 50_000_000n, ...at(8) },
  { kind: 'played', player: 'OTHER', game: 2, seconds: 60, ...at(30) },
  { kind: 'opened', player: 'STRANGER', payer: 'STRANGER', paid: 50_000_000n, ...at(31) },
  { kind: 'settled', player: 'STRANGER', used: 0n, refund: 50_000_000n, ...at(32) },
];

test('a wallet sees every pass it paid for, and a test account only its own', () => {
  assert.deepEqual(passesOf(story, 'KEY'), []);
  assert.deepEqual(passesOf(story, 'STRANGER').map(p => p.player), ['STRANGER']);
  assert.deepEqual(passesOf(story, 'WALLET').map(p => [p.player, !!p.settledAt]), [['OTHER', false], ['KEY', true]]);
  // the same key later plays a pass that somebody else paid for
  const later = [...story, { kind: 'opened', player: 'KEY', payer: 'KEY', paid: 50_000_000n, ...at(40) }, { kind: 'played', player: 'KEY', game: 1, seconds: 30, ...at(41) }] as ChainEvent[];
  const seconds = (who: string) => later.filter(e => e.kind === 'played' && playedOn(passesOf(later, who), e)).reduce((n, e) => n + (e as { seconds: number }).seconds, 0);
  assert.deepEqual([seconds('KEY'), seconds('WALLET')], [30, 360]);
  assert.deepEqual(passesOf(story), []);
  assert.deepEqual([allPasses(story)[0].shares, allPasses(story)[0].refund], [[], 50_000_000n]);
});

test('saves close together are one visit, and open passes show what is on the way', () => {
  const visits = visitsTo(story, new Set([1, 2]));
  assert.deepEqual(visits.map(v => [v.player, v.game, v.seconds]), [['OTHER', 2, 60], ['KEY', 2, 60], ['KEY', 1, 240]]);
  assert.deepEqual(visitStats(visits), { visits: 3, players: 2, seconds: 360, average: 120, cameBack: 1 });
  const games = [made(1, null), made(2, { game: 1, bps: 2_000 })];
  // only the minute on the pass that is still open, after the 5% fee, with a fifth going up to game 1
  assert.deepEqual(onTheWay(story, games, 'G2'), { amount: 760_000n, passes: 1 });
  assert.deepEqual(onTheWay(story, games, 'G1'), { amount: 190_000n, passes: 1 });
  assert.deepEqual(playByDay(story, e => e.game === 2, Date.parse('2026-12-29T12:00:00Z')).at(-1), { day: '2026-12-29', seconds: 120, players: 2 });
});

test('nobody climbs the list by playing their own game', () => {
  const mine = { ...made(1, null), owner: 'WALLET' }, other = made(2, null);
  assert.deepEqual([...popularity(story, [mine, other])], [[2, 120]]);
});

test('a game opened at its own address leads to its listing', () => {
  const at = (id: number, url: string, open = true) => ({ ...made(id, null), url, open });
  const games = [at(1, 'https://a.dev/game/', false), at(2, 'https://a.dev/game/'), at(3, 'https://a.dev/game/index.html'), at(4, 'https://b.dev/')];
  assert.equal(listingOf('https://a.dev/game/index.html', games)?.id, 2);
  assert.equal(listingOf('https://b.dev', games)?.id, 4);
  assert.equal(listingOf('https://c.dev/', games), undefined);
  assert.equal(listingOf('javascript:alert(1)', games), undefined);
});

/** Runs the real kit in a pretend game page and returns what it told VibeDock, and what it wrote into the page. */
function runKit(tag: Record<string, string>, { framedBy, at = 'game.dev', referrer }: { framedBy: string | null; at?: string; referrer?: string }) {
  const heard: { owner: string; playing: boolean }[] = [], written: string[] = [];
  const element = () => ({ style: {}, append() {} });
  const window: Record<string, any> = { parent: { postMessage: (m: any) => heard.push(m) } };
  if (!framedBy) window.parent = window;
  let tick = () => {};
  runInNewContext(readFileSync(new URL('../public/kit.js', import.meta.url), 'utf8'), {
    window, URL, console, navigator: {}, performance, addEventListener() {}, setInterval: (f: () => void) => { tick = f; },
    location: { hostname: at, origin: `https://${at}`, pathname: '/', ancestorOrigins: referrer === undefined ? (framedBy ? [framedBy] : []) : undefined },
    document: { referrer: referrer ?? '', currentScript: { dataset: tag }, title: 'A game', hidden: false, body: element(), write: (s: string) => written.push(s), getElementById: element, createElement: element },
  });
  return { heard, written, kit: window.VibeDock, tick: () => tick() };
}
const DOCK = 'https://vibedock-games.vercel.app';

test('one line is enough to name the owner, and a game can still say when it is being played', () => {
  const game = runKit({ owner: 'GMAKER' }, { framedBy: DOCK });
  assert.deepEqual([game.heard[0].owner, game.heard[0].playing], ['GMAKER', true]);
  game.kit.init({ isPlaying: () => false });
  game.tick();
  assert.deepEqual([game.heard.at(-1)!.owner, game.heard.at(-1)!.playing], ['GMAKER', false]);
});

test('a game kept to VibeDock loads there and nowhere else', () => {
  const only = { owner: 'GMAKER', only: '' };
  assert.equal(runKit(only, { framedBy: DOCK }).written.length, 0);
  assert.equal(runKit(only, { framedBy: null, at: 'localhost' }).written.length, 0);
  assert.equal(runKit(only, { framedBy: null }).written.length, 1);
  assert.equal(runKit(only, { framedBy: 'https://elsewhere.dev' }).written.length, 1);
  assert.equal(runKit({ owner: 'GMAKER' }, { framedBy: null }).written.length, 0);
  // Firefox names the framing page only as the referrer; a game that moved between its own pages is left alone
  const inFirefox = (referrer: string) => runKit(only, { framedBy: 'unknown', referrer }).written.length;
  assert.deepEqual([`${DOCK}/`, 'https://elsewhere.dev/', 'https://game.dev/menu', ''].map(inFirefox), [0, 1, 0, 0]);
});

test('a lost connection is explained in words', () => {
  assert.match(explain(new TypeError('Failed to fetch')), /did not answer/);
});

test('a dropped picture is named by its hash, and cut from its middle', () => {
  const ref = pictureRef(new Uint8Array(32).fill(10));
  assert.equal(ref, `stellar:${'0a'.repeat(32)}`);
  assert.deepEqual(pictureName(ref), new Uint8Array(32).fill(10));
  for (const other of ['', 'https://a.dev/x.png', 'stellar:0a', `${ref}0`]) assert.equal(pictureName(other), null);
  assert.deepEqual(middle(1280, 720), { x: 0, y: 0, w: 1280, h: 720 });
  assert.deepEqual(middle(1000, 2000), { x: 0, y: 718.75, w: 1000, h: 562.5 });
});

test('a link that cannot be a playable game is caught before it is opened', () => {
  assert.match(notAGame('https://github.com/me/my-game')!, /code, not the game/);
  assert.match(notAGame('https://me.itch.io/my-game')!, /itch\.io/);
  for (const fine of ['https://me.github.io/my-game/', 'https://my-game.vercel.app/', 'not a link']) assert.equal(notAGame(fine), null);
});
