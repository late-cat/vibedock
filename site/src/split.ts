// The same arithmetic as `settle` in the contract, so the bar shows what will really be paid.
export type Share = { game: number; seconds: number; amount: bigint };

export function splitPass(paid: bigint, feeBps: number, plays: Map<number, number>): { shares: Share[]; fee: bigint } {
  const rows = [...plays].filter(([, s]) => s > 0).sort(([a], [b]) => a - b);
  const total = rows.reduce((sum, [, s]) => sum + s, 0);
  if (!total) return { shares: [], fee: 0n };
  const fee = (paid * BigInt(feeBps)) / 10_000n;
  let left = paid - fee;
  const pool = left;
  const shares = rows.map(([game, seconds], i) => {
    const amount = i === rows.length - 1 ? left : (pool * BigInt(seconds)) / BigInt(total);
    left -= amount;
    return { game, seconds, amount };
  });
  return { shares, fee };
}
