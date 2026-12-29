import { Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FEE_BPS, PER_MINUTE, type Game } from '../chain';
import { dollars, tone } from '../format';
import { splitPass } from '../split';
import { Clip, stillsOnly } from './Clip';
import { Cover } from './GameCard';

const EXAMPLE = [1_200, 720, 960];

/** One pass, drawn as the games themselves: each game's panel is as wide as its share of the money. */
export function Stage({ games }: { games: Game[] | null }) {
  const [moving, setMoving] = useState(() => !stillsOnly());
  const [split, setSplit] = useState(false);
  const three = games?.slice(0, 3);
  const ready = !!three;
  useEffect(() => { if (!ready) return; const t = setTimeout(() => setSplit(true), 350); return () => clearTimeout(t); }, [ready]);
  if (!three) return <div className="h-[34rem] rounded-[2rem] border-2 border-line bg-white sm:h-[27rem]" />;
  if (!three.length) return null;
  const { shares } = splitPass({ paid: 50_000_000n, perMinute: PER_MINUTE, feeBps: FEE_BPS }, new Map(three.map((g, i) => [g.id, EXAMPLE[i]])));
  return (
    <figure>
      <div className="pop relative flex h-[34rem] flex-col overflow-hidden rounded-[2rem] border-2 border-ink bg-ink sm:h-[27rem] sm:flex-row" style={{ '--pop': 'var(--color-ink)' } as React.CSSProperties}>
        {three.map((g, i) => {
          const share = shares.find(s => s.game === g.id)!;
          return (
            <a key={g.id} href={`#/play/${g.id}`} aria-label={`Play ${g.title}`} style={{ flexGrow: split ? share.seconds : 960 }}
              className="group relative min-h-0 min-w-0 basis-0 overflow-hidden border-ink transition-[flex-grow] duration-1000 ease-bounce focus-visible:z-10 focus-visible:-outline-offset-4 max-sm:not-first:border-t-2 sm:not-first:border-l-2">
              <Cover game={g} className="size-full" eager><Clip cover={g.cover} on={moving} /></Cover>
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-x-3 border-t-2 border-ink px-4 py-2.5 text-ink sm:px-5 sm:py-3" style={{ background: tone(g.id) }}>
                <span className="min-w-0">
                  <span className="block truncate font-heading text-lg font-extrabold leading-tight sm:text-xl">{g.title}</span>
                  <span className="block text-sm font-semibold">{share.seconds / 60} min played</span>
                </span>
                <span className="ml-auto font-heading text-2xl font-extrabold tabular-nums sm:text-3xl">{dollars(share.amount)}</span>
              </span>
            </a>
          );
        })}
        <p className="absolute left-3 top-3 rounded-full border-2 border-ink bg-white px-4 py-1.5 font-heading text-sm font-bold text-ink">Example: one $5 pass</p>
        <button type="button" onClick={() => setMoving(v => !v)} aria-label={moving ? 'Pause the clips' : 'Play the clips'} className="absolute right-3 top-3 grid size-11 place-items-center rounded-full border-2 border-ink bg-white text-ink hover:bg-amber">
          {moving ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
        </button>
      </div>
      <figcaption className="mt-5 text-center text-sm text-quiet">If one player spends 48 minutes in these games, it costs $4.80. The makers get the amounts above, VibeDock keeps 5%, and the other 20 cents go back.</figcaption>
    </figure>
  );
}
