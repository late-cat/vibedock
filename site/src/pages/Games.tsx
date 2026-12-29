import { Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PER_MINUTE, type Game } from '../chain';
import { dollars, tone } from '../format';
import { Clip, stillsOnly } from '../parts/Clip';
import { Cover } from '../parts/GameCard';
import { GameShelf } from '../parts/GameShelf';
import { LinkButton, Note } from '../parts/ui';
import { usePlayer } from '../player';
import { costOf, lengthOf, splitPass } from '../split';

/** Everything there is to play, with the pass that opens it. */
export function Games() {
  const { games, gamesError, pass, plays, reloadGames } = usePlayer();
  useEffect(() => { void reloadGames(); }, [reloadGames]);
  const shown = games?.filter(g => g.open && !g.hidden);
  const played = [...plays].sort(([, a], [, b]) => b - a)[0]?.[0];
  const last = pass ? shown?.find(g => g.id === played) : undefined;
  const front = last ?? shown?.[0];
  const seconds = [...plays.values()].reduce((n, s) => n + s, 0);
  const left = pass && costOf(pass, seconds) < pass.paid ? { money: splitPass(pass, plays).refund, time: lengthOf(pass) - seconds } : null;
  return (
    <div className="pt-14">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <h1 className="mr-auto text-5xl">Games</h1>
        <p className="text-quiet">
          {left ? <><b className="text-ink">{dollars(left.money)} left on your pass</b>, about {Math.max(1, Math.floor(left.time / 60))} min of play. It opens every game here.</>
            : pass ? <>Your pass is used up. <a href="#/player" className="font-semibold text-violet-deep underline decoration-2 underline-offset-2">Finish it</a> to start a new one.</>
            : <>One pass opens every game here, at {dollars(PER_MINUTE)} a minute.</>}
        </p>
      </div>
      {gamesError && <div className="mt-6"><Note>{gamesError}</Note></div>}
      {!shown && !gamesError && <p className="mt-6 text-quiet">Reading the list from Stellar…</p>}
      {front && <Front game={front} again={!!last} />}
      {shown && <section aria-labelledby="all" className="mt-14"><h2 id="all" className="text-3xl">All games</h2><GameShelf games={shown} /></section>}
    </div>
  );
}

/** The big screen: the game on your pass, or the first one listed, with its clip running. */
function Front({ game, again }: { game: Game; again: boolean }) {
  const [moving] = useState(() => !stillsOnly());
  return (
    <section aria-label={game.title} className="pop mt-7 overflow-hidden rounded-[2rem] border-2 border-ink bg-ink lg:grid lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]" style={{ '--pop': tone(game.id) } as React.CSSProperties}>
      <Cover game={game} className="aspect-video" eager><Clip cover={game.cover} on={moving} /></Cover>
      <div className="flex flex-col items-start justify-center p-6 text-white sm:p-8">
        <h2 className="text-4xl [overflow-wrap:anywhere]">{game.title}</h2>
        <p className="mt-3 text-slate-300 [overflow-wrap:anywhere]">{game.about}</p>
        <LinkButton href={`#/play/${game.id}`} className="mt-6"><Play size={18} aria-hidden />{again ? 'Keep playing' : 'Play'}</LinkButton>
      </div>
    </section>
  );
}
