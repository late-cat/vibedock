import { useState, type ReactNode } from 'react';
import { PER_MINUTE, type Game } from '../chain';
import { tone } from '../format';
import { usePlayer } from '../player';
import { useCover } from '../useCover';
import { Clip, stillsOnly } from './Clip';

export const Cover = ({ game, className = '', eager, children }: { game: Pick<Game, 'title' | 'cover'> & { id: number }; className?: string; eager?: boolean; children?: ReactNode }) => {
  const src = useCover(game.cover);
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: tone(game.id) }}>
      <span aria-hidden className="absolute inset-0 grid place-items-center p-4 text-center font-heading text-3xl font-extrabold text-ink">{game.title}</span>
      {src && <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" onError={e => { e.currentTarget.hidden = true; }} />}
      {children}
    </div>
  );
};

export const GameCard = ({ game }: { game: Game }) => {
  const { games } = usePlayer();
  const parent = games?.find(g => g.id === game.parent?.game);
  const [over, setOver] = useState(false);
  const on = () => setOver(!stillsOnly()), off = () => setOver(false);
  return (
  <a onPointerEnter={on} onPointerLeave={off} onFocus={on} onBlur={off} href={`#/play/${game.id}`} className="pop pop-press group flex flex-col overflow-hidden rounded-3xl border-2 border-ink bg-white" style={{ '--pop': tone(game.id) } as React.CSSProperties}>
    <Cover game={game} className="aspect-video border-b-2 border-ink"><Clip cover={game.cover} on={over} /></Cover>
    <div className="flex grow flex-col p-5">
      <h3 className="text-2xl [overflow-wrap:anywhere]">{game.title}</h3>
      <p className="mt-2 text-quiet [overflow-wrap:anywhere]">{game.about}</p>
      <p className="mt-auto flex items-center gap-3 pt-4 text-sm text-quiet">
        <span><b className="block text-ink">{Number(PER_MINUTE) / 1e5} cents a minute</b>{parent ? `Remix of ${parent.title}, pays it ${game.parent!.bps / 100}%` : game.royaltyBps ? `Open to remixes at ${game.royaltyBps / 100}%` : null}</span>
        <span className="ml-auto shrink-0 rounded-full border-2 border-ink px-4 py-1 font-heading font-bold text-ink transition-colors group-hover:bg-amber">Play</span>
      </p>
    </div>
  </a>
  );
};
