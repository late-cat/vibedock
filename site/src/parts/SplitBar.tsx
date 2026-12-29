import type { Game } from '../chain';
import { dollars, duration, tone } from '../format';
import { payLine } from '../lineage';
import type { Share } from '../split';

const titleOf = (games: Game[] | null, id: number) => games?.find(g => g.id === id)?.title ?? `Game ${id}`;

/** What a remix's part of the pass sends up to the games it came from. */
const royalties = (s: Share, games: Game[] | null) => {
  const game = games?.find(g => g.id === s.game);
  return game?.parent ? payLine(game, s.amount, games!).slice(1).map((step, i, all) => ({ ...step, first: i === all.length - 1 })) : [];
};

/** The pass as one bar, each game taking the width it has earned. */
export function SplitBar({ shares, games, legend = true, className = '' }: { shares: Share[]; games: Game[] | null; legend?: boolean; className?: string }) {
  const total = shares.reduce((sum, s) => sum + s.seconds, 0);
  const label = shares.length ? shares.map(s => `${titleOf(games, s.game)} ${dollars(s.amount)}`).join(', ') : 'Nothing played yet';
  return (
    <div className={className}>
      <div role="img" aria-label={label} className="flex h-6 overflow-hidden rounded-full border-2 border-ink bg-white">
        {shares.map((s, i) => (
          <div key={s.game} className={`h-full transition-[width] duration-700 ease-out ${i ? 'border-l-2 border-ink' : ''}`} style={{ width: `${(s.seconds / total) * 100}%`, background: tone(s.game) }} />
        ))}
      </div>
      {legend && (
        <ul className="mt-4 grid gap-2">
          {shares.map(s => (
            <li key={s.game}><div className="flex items-center gap-3">
              <span className="size-4 shrink-0 rounded-full border-2 border-ink" style={{ background: tone(s.game) }} />
              <span className="font-semibold">{titleOf(games, s.game)}</span>
              <span className="text-sm text-quiet">{duration(s.seconds)}</span>
              <span className="ml-auto font-heading text-lg font-bold tabular-nums">{dollars(s.amount)}</span></div>
              {royalties(s, games).map(r => <p key={r.game} className="ml-7 flex text-sm text-quiet"><span aria-hidden className="mr-1.5">↳</span>of which to {titleOf(games, r.game)}, the {r.first ? 'original' : 'game it came from'}<span className="ml-auto tabular-nums">{dollars(r.keeps)}</span></p>)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
