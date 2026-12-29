import { txUrl, type Game, type Payout } from '../chain';
import { ago, dollars, duration, short, tone } from '../format';
import { usePlayer } from '../player';
import { Card, Out } from './ui';

/** With `mine`, a royalty that left one of those games for somebody else's is shown as money going out. */
export function PayoutList({ rows, mine }: { rows: Payout[]; mine?: Game[] }) {
  const { games } = usePlayer();
  const title = (id: number) => games?.find(g => g.id === id)?.title ?? `Game ${id}`;
  return (
    <Card className="mt-8 overflow-hidden">
      <ul className="divide-y-2 divide-line">
        {rows.map((r, i) => {
          const out = !!r.from && !!mine && !mine.some(g => g.id === r.game);
          return (
          <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
            <span className="size-4 rounded-full border-2 border-ink" style={{ background: tone(out ? r.from! : r.game) }} />
            <span className="font-semibold">{title(out ? r.from! : r.game)}</span>
            <span className="text-sm text-quiet">{out ? `royalty to ${title(r.game)}` : r.from ? `royalty from its remix ${title(r.from)}` : `${duration(r.seconds)} by ${short(r.player)}`}, {ago(r.at)}</span>
            <span className="ml-auto font-heading text-lg font-bold tabular-nums">{out && '−'}{dollars(r.amount)}</span>
            <Out href={txUrl(r.tx)}>Proof</Out>
          </li>
          );
        })}
      </ul>
    </Card>
  );
}
