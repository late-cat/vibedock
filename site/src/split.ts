// The same arithmetic as `settle` in the contract, so the meter shows what will really be charged.
export type Share = { game: number; seconds: number; amount: bigint };
/** What a pass holds, what a minute of play takes from it, and the platform's part of that. */
export type Terms = { paid: bigint; perMinute: bigint; feeBps: number };

export const costOf = ({ perMinute }: Pick<Terms, 'perMinute'>, seconds: number) => (BigInt(Math.floor(seconds)) * perMinute) / 60n;

/** How long a pass lasts, in seconds. */
export const lengthOf = ({ paid, perMinute }: Pick<Terms, 'paid' | 'perMinute'>) => Number((paid * 60n) / perMinute);

/** Charges a pass for the minutes on it: each game's part, the fee, and what goes back to whoever paid. */
export function splitPass(terms: Terms, plays: Map<number, number>): { shares: Share[]; fee: bigint; used: bigint; refund: bigint } {
  const rows = [...plays].filter(([, s]) => s > 0).sort(([a], [b]) => a - b);
  const total = rows.reduce((sum, [, s]) => sum + s, 0);
  const cost = costOf(terms, total);
  const used = cost < terms.paid ? cost : terms.paid;
  const fee = (used * BigInt(terms.feeBps)) / 10_000n;
  const pool = used - fee;
  let left = pool;
  const shares = rows.map(([game, seconds], i) => {
    const amount = i === rows.length - 1 ? left : (pool * BigInt(seconds)) / BigInt(total);
    left -= amount;
    return { game, seconds, amount };
  });
  return { shares, fee, used, refund: terms.paid - used };
}
