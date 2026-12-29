import { ancestors, canRemix, MAX_LINE } from '../lineage';
import { safeUrl } from '../format';
import { AgentPrompt } from '../parts/AgentPrompt';
import { GameCard } from '../parts/GameCard';
import { Lineage } from '../parts/Lineage';
import { LinkButton, Out } from '../parts/ui';
import { usePlayer } from '../player';
import { NotFound } from './NotFound';

/** Everything somebody needs to build on a game: its code, its price, and what the original gets. */
export function Remix({ id }: { id: number }) {
  const { games, gamesError } = usePlayer();
  const game = games?.find(g => g.id === id);
  if (!game && games) return <NotFound what="That game does not exist" />;
  if (!game) return <p className="pt-20 text-center text-quiet">{gamesError ?? 'Loading the game'}</p>;
  const source = safeUrl(game.source);
  const remixes = games!.filter(g => g.parent?.game === id && g.open && !g.hidden);
  const free = canRemix(game, games!);
  const mine = { id: games!.length + 1, title: 'Your remix', parent: { game: id, bps: game.royaltyBps } };
  return (
    <div className="pt-14">
      <h1 className="text-5xl [overflow-wrap:anywhere]">Remix {game.title}</h1>
      {free ? (
        <>
          <p className="mt-4 max-w-2xl text-lg text-quiet">Take it, change it, publish it as yours. {game.royaltyBps / 100}% of what your remix earns goes back to {game.title}, paid by the contract from every minute played. Neither of you can change that later.</p>
          <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-2">
            <section><h2 className="mb-4 text-2xl">If one player plays it for 50 minutes</h2><Lineage game={mine} games={games!} /><p className="mt-3 text-sm text-quiet">Fifty minutes are $5, less our 5%.</p></section>
            <section className="rounded-3xl bg-ink p-6 text-white">
              <h2 className="mb-4 text-2xl">Give this to your agent</h2>
              <AgentPrompt task={`remix game ${id}, ${game.title}${source ? `, from ${source}` : ''}`} />
              <div className="mt-6 flex flex-wrap items-center gap-4"><LinkButton look="plain" href={`#/publish?remix=${id}`}>I already have a remix</LinkButton></div>
            </section>
          </div>
          {source && <p className="mt-6">The code is here: <Out href={source}>{source.replace('https://', '')}</Out></p>}
        </>
      ) : <p className="mt-4 max-w-2xl text-lg text-quiet">{ancestors(game, games!).length >= MAX_LINE - 1 ? 'This is already a remix of a remix, and a line holds three games. Remix one of the games it came from.' : 'Its owner has not opened it to remixes.'}</p>}
      {!free && <div className="mt-7 flex flex-wrap gap-4"><LinkButton href="#/games">All games</LinkButton>{game.open && !game.hidden && <LinkButton look="plain" href={`#/play/${id}`}>Play it</LinkButton>}</div>}
      {remixes.length > 0 && <section className="mt-16"><h2 className="text-3xl">Remixes of it</h2><div className="mt-6 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">{remixes.map(g => <GameCard key={g.id} game={g} />)}</div></section>}
    </div>
  );
}
