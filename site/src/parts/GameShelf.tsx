import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { popularity } from '../activity';
import { readEvents, type Game } from '../chain';
import { shelve, type Kind, type Sort } from '../shelf';
import { GameCard } from './GameCard';
import { Button, Chip } from './ui';

const KINDS: [Kind, string][] = [['all', 'All'], ['open', 'Open to remixes'], ['remixes', 'Remixes']];
const PAGE = 9;

export function GameShelf({ games }: { games: Game[] }) {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind>('all');
  const [sort, setSort] = useState<Sort>('played');
  const [room, setRoom] = useState(PAGE);
  const [seconds, setSeconds] = useState(new Map<number, number>());
  useEffect(() => {
    // only the order depends on it, so without an answer the games stay in the order they were listed
    readEvents().then(events => setSeconds(popularity(events, games)), () => {});
  }, [games]);
  // a filter that would show nothing is not offered
  const kinds = KINDS.filter(([k]) => k === 'all' || shelve(games, { text: '', kind: k, sort: 'new' }, new Map()).length);
  const found = useMemo(() => shelve(games, { text, kind, sort }, seconds), [games, text, kind, sort, seconds]);
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="relative w-full sm:w-72"><span className="sr-only">Search games</span><Search size={18} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-quiet" />
          <input type="search" className="field pl-11!" placeholder="Search games" value={text} onChange={e => { setText(e.target.value); setRoom(PAGE); }} /></label>
        {kinds.length > 1 && kinds.map(([k, label]) => <Chip key={k} on={kind === k} onClick={() => { setKind(k); setRoom(PAGE); }}>{label}</Chip>)}
        <label className="flex items-center gap-2 text-sm font-semibold sm:ml-auto">Sort by<select className="field w-auto! py-2!" value={sort} onChange={e => setSort(e.target.value as Sort)}><option value="played">Most played this week</option><option value="new">Newest</option></select></label>
      </div>
      <p className="sr-only" aria-live="polite">{found.length} games</p>
      <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">{found.slice(0, room).map(g => <GameCard key={g.id} game={g} />)}</div>
      {!found.length && <p className="text-quiet">{games.length ? 'No game matches that.' : 'No games yet.'}</p>}
      {found.length > room && <div className="mt-9 text-center"><Button look="plain" onClick={() => setRoom(room + PAGE)}>Show more, {found.length - room} left</Button></div>}
    </>
  );
}
