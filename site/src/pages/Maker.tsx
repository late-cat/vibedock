import { accountUrl } from '../chain';
import { short } from '../format';
import { GameShelf } from '../parts/GameShelf';
import { Note, Out } from '../parts/ui';
import { usePlayer } from '../player';

/** Everything one account has published, at an address the maker can share. */
export function Maker({ address }: { address: string }) {
  const { games, gamesError } = usePlayer();
  const theirs = games?.filter(g => g.owner === address && g.open && !g.hidden);
  return (
    <div className="pt-14">
      <h1 className="text-5xl">Games by {short(address)}</h1>
      <p className="mt-3 text-quiet">{theirs && `${theirs.length} ${theirs.length === 1 ? 'game' : 'games'} published. `}<Out href={accountUrl(address)}>This account on Stellar</Out></p>
      {gamesError && <div className="mt-6"><Note>{gamesError}</Note></div>}
      {theirs && <GameShelf games={theirs} />}
    </div>
  );
}
