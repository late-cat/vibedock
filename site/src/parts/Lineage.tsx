import { ArrowDown } from 'lucide-react';
import type { Game } from '../chain';
import { dollars, tone } from '../format';
import { payLine } from '../lineage';

const EXAMPLE = 47_500_000n;

/** One pass spent on a remix, followed up to the original. `game` may be one that is not published yet. */
export function Lineage({ game, games, amount = EXAMPLE }: { game: Pick<Game, 'id' | 'title' | 'parent'>; games: Game[]; amount?: bigint }) {
  const steps = payLine(game, amount, games);
  const all = [game, ...games];
  return (
    <ol className="grid">
      {steps.map((s, i) => {
        const at = all.find(g => g.id === s.game)!;
        return (
          <li key={s.game}>
            {i > 0 && <p className="my-1 ml-6 flex items-center gap-2 text-sm font-semibold"><ArrowDown size={20} strokeWidth={3} aria-hidden className="royalty-drop" />{all.find(g => g.id === steps[i - 1].game)!.parent!.bps / 100}% goes back, every time</p>}
            <div className="flex items-center gap-3 rounded-2xl border-2 border-ink px-4 py-3 text-ink" style={{ background: tone(at.id) }}>
              <span className="min-w-0"><span className="block truncate font-heading text-lg font-extrabold leading-tight">{at.title}</span><span className="block text-sm font-semibold">{i === 0 ? 'the remix, played' : at.parent ? 'a remix too' : 'the original'}</span></span>
              <span className="ml-auto font-heading text-2xl font-extrabold tabular-nums">{dollars(s.keeps)}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
