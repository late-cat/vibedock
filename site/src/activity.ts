// What the contract's events say about one player, or about one maker's games.
import { FEE_BPS, PASS_DOLLARS, PER_MINUTE, type ChainEvent, type Game } from './chain';
import { payLine } from './lineage';
import { splitPass, type Share } from './split';
import { csv, exact, lastDays, shareOf } from './stats';

export type PastPass = { player: string; payer?: string; paid?: bigint; openedAt?: string; settledAt?: string; tx?: string; used: bigint; refund: bigint; shares: Share[] };

/** Every pass in the events, newest first. One without `settledAt` is still open, and its figures are what it would pay now. */
export function allPasses(events: ChainEvent[]): PastPass[] {
  const passes: PastPass[] = [];
  const open = new Map<string, PastPass>();
  // a pass opened before the events begin is known only from what it did later
  const of = (player: string) => {
    let pass = open.get(player);
    if (!pass) { pass = { player, used: 0n, refund: 0n, shares: [] }; open.set(player, pass); passes.push(pass); }
    return pass;
  };
  const paid = new Map<string, Share[]>();
  for (const e of events) {
    if (e.kind === 'opened') {
      open.delete(e.player);
      Object.assign(of(e.player), { payer: e.payer, paid: e.paid, openedAt: e.at });
    } else if (e.kind === 'played') {
      const { shares } = of(e.player);
      const share = shares.find(s => s.game === e.game);
      if (share) share.seconds += e.seconds; else shares.push({ game: e.game, seconds: e.seconds, amount: 0n });
    } else if (e.kind === 'paid') {
      const key = `${e.tx} ${e.player}`;
      paid.set(key, [...(paid.get(key) ?? []), { game: e.game, seconds: e.seconds, amount: e.amount }]);
    } else if (e.kind === 'settled') {
      Object.assign(of(e.player), { settledAt: e.at, tx: e.tx, used: e.used, refund: e.refund, shares: paid.get(`${e.tx} ${e.player}`) ?? [] });
      open.delete(e.player);
    }
  }
  for (const pass of open.values()) {
    const { shares, used, refund } = splitPass({ paid: pass.paid ?? BigInt(PASS_DOLLARS) * 10_000_000n, perMinute: PER_MINUTE, feeBps: FEE_BPS }, new Map(pass.shares.map(s => [s.game, s.seconds])));
    Object.assign(pass, { shares, used, refund });
  }
  for (const pass of passes) pass.shares.sort((a, b) => b.seconds - a.seconds);
  return passes.reverse();
}

/** The passes `payer` paid for, in any browser: a wallet's, or those of a browser's own test account. The two never mix. */
export const passesOf = (events: ChainEvent[], payer?: string) => (payer ? allPasses(events).filter(p => (p.payer ?? p.player) === payer) : []);

/** Whether something was played on one of these passes: a key plays passes one after another, and different people may pay for them. */
export const playedOn = (passes: PastPass[], e: { player: string; at: string }) =>
  passes.some(p => p.player === e.player && (p.openedAt ?? '') <= e.at && (!p.settledAt || e.at <= p.settledAt));

/** Time and money per game over some passes, most played first. */
export function favourites(passes: PastPass[]): Share[] {
  const games = new Map<number, Share>();
  for (const s of passes.flatMap(p => p.shares)) {
    const g = games.get(s.game) ?? { game: s.game, seconds: 0, amount: 0n };
    games.set(s.game, { ...g, seconds: g.seconds + s.seconds, amount: g.amount + s.amount });
  }
  return [...games.values()].sort((a, b) => b.seconds - a.seconds);
}

/**
 * Seconds played per game, for the order of the shelf. A maker's own passes are left out, so nobody climbs by playing
 * their own game.
 */
export function popularity(events: ChainEvent[], games: Game[]): Map<number, number> {
  const sum = new Map<number, number>();
  for (const pass of allPasses(events)) for (const s of pass.shares) {
    const game = games.find(g => g.id === s.game);
    if (game && !isMaker(game, pass.player, pass.payer)) sum.set(s.game, (sum.get(s.game) ?? 0) + s.seconds);
  }
  return sum;
}

export const isMaker = (game: Game, ...who: (string | undefined)[]) => who.some(a => !!a && (game.owner === a || shareOf(game, a) > 0));

export type Visit = { player: string; game: number; seconds: number; at: string };
/** The site saves playtime every two minutes, so saves that follow each other closely are one visit. */
const SAME_VISIT_MS = 5 * 60_000;

/** Visits to some games, newest first. */
export function visitsTo(events: ChainEvent[], games: Set<number>): Visit[] {
  const visits: Visit[] = [];
  const latest = new Map<string, Visit>();
  for (const e of events) {
    if (e.kind !== 'played' || !games.has(e.game)) continue;
    const key = `${e.player} ${e.game}`;
    const last = latest.get(key);
    if (last && Date.parse(e.at) - e.seconds * 1000 - Date.parse(last.at) < SAME_VISIT_MS) { last.seconds += e.seconds; last.at = e.at; continue; }
    const visit = { player: e.player, game: e.game, seconds: e.seconds, at: e.at };
    latest.set(key, visit);
    visits.push(visit);
  }
  return visits.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

export function visitStats(visits: Visit[]) {
  const perPlayer = new Map<string, number>();
  for (const v of visits) perPlayer.set(v.player, (perPlayer.get(v.player) ?? 0) + 1);
  const seconds = visits.reduce((n, v) => n + v.seconds, 0);
  return {
    visits: visits.length, players: perPlayer.size, seconds,
    average: visits.length ? seconds / visits.length : 0,
    cameBack: [...perPlayer.values()].filter(n => n > 1).length,
  };
}

/** Seconds played and different players on each of the last seven days. */
export function playByDay(events: ChainEvent[], wanted: (e: { player: string; game: number; at: string }) => boolean, now = Date.now()) {
  const played = events.filter(e => e.kind === 'played').filter(wanted);
  return lastDays(now).map(day => {
    const rows = played.filter(e => e.at.startsWith(day));
    return { day, seconds: rows.reduce((n, e) => n + e.seconds, 0), players: new Set(rows.map(e => e.player)).size };
  });
}

/** What passes that are still open would pay `address` if every one of them were settled now. */
export function onTheWay(events: ChainEvent[], games: Game[], address: string) {
  let amount = 0n, passes = 0;
  for (const pass of allPasses(events)) {
    if (pass.settledAt) continue;
    let mine = 0n;
    for (const s of pass.shares) {
      const game = games.find(g => g.id === s.game);
      if (game) for (const step of payLine(game, s.amount, games)) mine += (step.keeps * BigInt(shareOf(games.find(g => g.id === step.game)!, address))) / 10_000n;
    }
    if (mine > 0n) { amount += mine; passes++; }
  }
  return { amount, passes };
}

/** A player's settled passes as a spreadsheet. */
export const passesCsv = (passes: PastPass[], games: Game[]) => csv([['finished', 'game', 'seconds played', 'game got', 'transaction'],
  ...passes.filter(p => p.settledAt).flatMap(p => p.shares.map(s => [p.settledAt!, games.find(g => g.id === s.game)?.title ?? `Game ${s.game}`, s.seconds, exact(s.amount), p.tx!]))]);
