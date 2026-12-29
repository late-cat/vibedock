import type { Game } from './chain';

export const MAX_LINE = 3;

/** The games a remix came from, nearest first. Empty for an original. */
export function ancestors(game: Pick<Game, 'parent'> | undefined, games: Game[]): Game[] {
  const line: Game[] = [];
  for (let at = game; at?.parent && line.length < MAX_LINE; at = line.at(-1)) {
    const parent = games.find(g => g.id === at!.parent!.game);
    if (!parent) break;
    line.push(parent);
  }
  return line;
}

export type Step = { game: number; keeps: bigint };

/** Where a game's part of a pass ends up, with the same arithmetic as `credit_game` in the contract. */
export function payLine(game: Pick<Game, 'id' | 'parent'>, amount: bigint, games: Game[]): Step[] {
  const steps: Step[] = [];
  let left = amount;
  for (const at of [game, ...ancestors(game, games)]) {
    const up = at.parent ? (left * BigInt(at.parent.bps)) / 10_000n : 0n;
    steps.push({ game: at.id, keeps: left - up });
    left = up;
  }
  return steps;
}

export const canRemix = (game: Game, games: Game[]) => game.open && !game.hidden && game.royaltyBps > 0 && ancestors(game, games).length < MAX_LINE - 1;
