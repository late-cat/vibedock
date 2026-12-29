import { useEffect } from 'react';
import { listingOf } from '../shelf';
import { LinkButton } from '../parts/ui';
import { usePlayer } from '../player';

/** Where a game sends people who opened its own address: on to its listing here. */
export function Find({ link }: { link: string }) {
  const { games, gamesError } = usePlayer();
  const game = games && listingOf(link, games);
  useEffect(() => { if (game) location.replace(`#/play/${game.id}`); }, [game]);
  if (!games || game) return <p className="pt-20 text-center text-quiet" role="status">{gamesError ?? 'Finding the game'}</p>;
  return (
    <div className="mx-auto max-w-xl pt-20 text-center">
      <h1 className="text-5xl">That game is not published right now</h1>
      <p className="mt-5 text-lg text-quiet">Its maker may have taken it down for a while. There are others to play.</p>
      <LinkButton href="#/games" className="mt-8">All games</LinkButton>
    </div>
  );
}
