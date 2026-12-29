import type { Game } from './chain';
import { safeUrl } from './format';

export type Sort = 'played' | 'new';
export type Kind = 'all' | 'open' | 'remixes';

/** The games that match what somebody typed and chose. `seconds` is this week's playtime of each game. */
export function shelve(games: Game[], { text, kind, sort }: { text: string; kind: Kind; sort: Sort }, seconds: Map<number, number>): Game[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return games
    .filter(g => kind === 'all' || (kind === 'open' ? g.royaltyBps > 0 : !!g.parent))
    .filter(g => { const hay = `${g.title} ${g.about} ${g.owner}`.toLowerCase(); return words.every(w => hay.includes(w)); })
    .sort((a, b) => (sort === 'new' ? b.id - a.id : (seconds.get(b.id) ?? 0) - (seconds.get(a.id) ?? 0) || a.id - b.id));
}

/** The listing of a game, by the address the game itself has. Of several, the first one published. */
export function listingOf(link: string, games: Game[]): Game | undefined {
  const plain = (url: string) => safeUrl(url)?.replace(/[?#].*$/, '').replace(/\/?(index\.html)?$/, '');
  const at = plain(link);
  return at ? games.find(g => g.open && !g.hidden && plain(g.url) === at) : undefined;
}
