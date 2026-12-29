import type { Game, Payout } from './chain';

export const shareOf = (game: Game, address: string) => game.splits.filter(s => s.to === address).reduce((n, s) => n + s.bps, 0);

/** What a maker wants to know about one game. */
export function gameStats(payouts: Payout[], game: number) {
  const rows = payouts.filter(p => p.game === game);
  return {
    passes: rows.length,
    players: new Set(rows.map(r => r.player)).size,
    seconds: rows.reduce((n, r) => n + r.seconds, 0),
    earned: rows.reduce((n, r) => n + r.amount, 0n),
  };
}

/** Titles are written by strangers, so a cell may not start like a spreadsheet formula. */
const cell = (value: string | number) => {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
const exact = (units: bigint) => `${units / 10_000_000n}.${String(units % 10_000_000n).padStart(7, '0')}`;

/** Payouts as a spreadsheet, for a maker's own books. */
export function payoutsCsv(payouts: Payout[], games: Game[], address: string): string {
  const rows = payouts.flatMap(p => {
    const game = games.find(g => g.id === p.game);
    if (!game) return [];
    const share = shareOf(game, address);
    return [[p.at, game.title, p.seconds, exact(p.amount), share / 100, exact((p.amount * BigInt(share)) / 10_000n), p.player, p.tx]];
  });
  return [['date', 'game', 'seconds played', 'game earned', 'your share now (%)', 'your part', 'player', 'transaction'], ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
