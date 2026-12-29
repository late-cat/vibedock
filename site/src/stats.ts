import type { Game, Payout } from './chain';

export const shareOf = (game: Game, address: string) => game.splits.filter(s => s.to === address).reduce((n, s) => n + s.bps, 0);

/** What a maker wants to know about one game. `earned` is what stayed with it after royalties in both directions. */
export function gameStats(payouts: Payout[], game: number) {
  const plays = payouts.filter(p => p.game === game && !p.from);
  const sum = (rows: Payout[]) => rows.reduce((n, r) => n + r.amount, 0n);
  const fromPlay = sum(plays);
  const royalties = sum(payouts.filter(p => p.game === game && p.from));
  const paidUp = sum(payouts.filter(p => p.from === game));
  return {
    passes: plays.length,
    players: new Set(plays.map(r => r.player)).size,
    seconds: plays.reduce((n, r) => n + r.seconds, 0),
    fromPlay, royalties, paidUp,
    earned: fromPlay + royalties - paidUp,
  };
}

const DAY = 86_400_000;
/** The last seven days, oldest first, as 2026-12-29. */
export const lastDays = (now = Date.now()) => Array.from({ length: 7 }, (_, i) => new Date(now - (6 - i) * DAY).toISOString().slice(0, 10));

/** One person's part of what all their games earned, over the last seven days: in total, by day, and from how many players. */
export function makerStats(payouts: Payout[], games: Game[], address: string, now = Date.now()) {
  const share = new Map(games.map(g => [g.id, BigInt(shareOf(g, address))]));
  const part = (id: number | undefined, amount: bigint) => (amount * (share.get(id ?? 0) ?? 0n)) / 10_000n;
  const days = lastDays(now).map(day => ({ day, amount: 0n }));
  const players = new Set<string>();
  let seconds = 0, total = 0n;
  for (const p of payouts) {
    const mine = part(p.game, p.amount) - part(p.from, p.amount);
    total += mine;
    const day = days.find(d => p.at.startsWith(d.day));
    if (day) day.amount += mine;
    if (!p.from && share.has(p.game)) { players.add(p.player); seconds += p.seconds; }
  }
  return { total, days, players: players.size, seconds };
}

export function totals(payouts: Payout[]) {
  const plays = payouts.filter(p => !p.from);
  return {
    passes: new Set(plays.map(p => p.tx)).size,
    players: new Set(plays.map(p => p.player)).size,
    seconds: plays.reduce((n, p) => n + p.seconds, 0),
    paid: plays.reduce((n, p) => n + p.amount, 0n),
    royalties: payouts.reduce((n, p) => (p.from ? n + p.amount : n), 0n),
  };
}

export const csv = (rows: (string | number)[][]) => rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
/** Titles are written by strangers, so a cell may not start like a spreadsheet formula. */
const cell = (value: string | number) => {
  const text = String(value);
  if (typeof value === 'number') return text;
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
export const exact = (units: bigint): number | string => (units < 0n ? Number(units) / 1e7 : `${units / 10_000_000n}.${String(units % 10_000_000n).padStart(7, '0')}`);

/** Payouts as a spreadsheet, for a maker's own books. A royalty shows once with the game that got it and once, below zero, with the remix that paid it. */
export function payoutsCsv(payouts: Payout[], games: Game[], address: string): string {
  const line = (p: Payout, id: number, kind: string, amount: bigint) => {
    const game = games.find(g => g.id === id);
    if (!game) return [];
    const share = shareOf(game, address);
    return [[p.at, game.title, kind, p.seconds, exact(amount), share / 100, exact((amount * BigInt(share)) / 10_000n), p.player, p.tx]];
  };
  const rows = payouts.flatMap(p => (p.from ? [...line(p, p.game, 'royalty received', p.amount), ...line(p, p.from, 'royalty paid', -p.amount)] : line(p, p.game, 'play', p.amount)));
  return csv([['date', 'game', 'kind', 'seconds played', 'game earned', 'your share now (%)', 'your part', 'player', 'transaction'], ...rows]);
}
