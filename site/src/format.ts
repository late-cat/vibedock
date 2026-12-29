import { PASS_DOLLARS, PASS_XLM } from './chain';

export const dollars = (units: bigint | number) => {
  const v = Number(units) / 1e7;
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: v > 0 && v < 0.1 ? 4 : 2 })}`;
};

/** For amounts that grow while somebody watches: always a tenth of a cent. */
export const fine = (units: bigint) => `$${(Number(units) / 1e7).toFixed(3)}`;

export const duration = (seconds: number) => {
  const s = Math.floor(seconds);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
};

/** An amount of XLM as text from the network, kept exact and easy to read. */
export const xlm = (amount: string) => Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 });

/** Dollars as the XLM the till gives for them. */
export const asXlm = (units: bigint) => `${((Number(units) / 1e7) * PASS_XLM / PASS_DOLLARS).toLocaleString('en-US', { maximumFractionDigits: 2 })} XLM`;

export const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

export const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86_400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86_400)} d ago`;
};

const TONES = ['#8b5cf6', '#f472b6', '#fbbf24', '#34d399', '#60a5fa', '#fb923c'];
/** Each game keeps one colour everywhere, so a split can be read at a glance. */
export const tone = (game: number) => TONES[(game - 1) % TONES.length];

/** The owner and name in a GitHub link. */
export const repoOf = (link: string): string | null => link.trim().match(/^(?:https:\/\/)?github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?(?:[/?#].*)?$/)?.[1] ?? null;

/** Why a link cannot be a game players open, when the address alone already tells. */
export const notAGame = (link: string): string | null => {
  try {
    const { hostname, pathname } = new URL(link);
    if (/^(www\.)?github\.com$|^gist\.github\.com$/.test(hostname)) return 'This link shows the code, not the game. Use the address where the game itself opens, such as its GitHub Pages, Vercel or Netlify link.';
    if (hostname.endsWith('.itch.io') && pathname.length > 1) return 'An itch.io page does not open inside other sites. Put the game’s files on GitHub Pages, Vercel or Netlify, and use that link.';
  } catch { /* the form already asks for a real link */ }
  return null;
};

/** Only real https links are ever framed, linked or loaded: listings are written by strangers. */
export const safeUrl = (url: string): string | null => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.origin !== globalThis.location?.origin ? u.href : null;
  } catch { return null; }
};
export const coverUrl = (url: string): string | null => {
  const own = url.match(/^https:\/\/vibedock-games\.vercel\.app(\/covers\/[\w.-]+)$/);
  return own ? own[1] : safeUrl(url);
};
/** The launch games keep a short gameplay loop next to their cover: covers/skywake.jpg and covers/skywake.mp4. */
export const clipUrl = (cover: string): string | null => (cover.startsWith('https://vibedock-games.vercel.app/covers/') ? coverUrl(cover)?.replace(/\.jpg$/, '.mp4') ?? null : null);
