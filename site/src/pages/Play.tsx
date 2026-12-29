import { ArrowLeft, BadgeCheck, ChevronDown, ChevronUp, Loader2, Maximize } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PASS_XLM } from '../chain';
import { claimOf, useKit, type Claim } from '../kit';
import { ancestors } from '../lineage';
import { GameFrame } from '../parts/GameFrame';
import { ReceiptDialog } from '../parts/ReceiptDialog';
import { SplitBar } from '../parts/SplitBar';
import { Button, LinkButton } from '../parts/ui';
import { dollars, duration, safeUrl, tone } from '../format';
import { usePlayer, type Receipt } from '../player';
import { splitPass } from '../split';

const SAVE_EVERY_MS = 120_000;
const BAR_LEAVES_AFTER_MS = 4_000;

/**
 * Is somebody playing? A game with the kit says so itself, once a second. For a game without it, the best this page can
 * see is whether the game has the keyboard in a visible tab.
 */
function usePlaying(frame: React.RefObject<HTMLIFrameElement | null>, url: string | null) {
  const { report, spoken } = useKit(frame, url);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setFocused(!document.hidden && document.activeElement === frame.current), 500);
    return () => clearInterval(timer);
  }, [frame]);
  return { report, playing: spoken ? !!report?.playing : focused };
}

export function Play({ id }: { id: number }) {
  const { games, gamesError, pass, plays, busy, error, clearError, openPass, addPlay, save, settle, walletName } = usePlayer();
  const frame = useRef<HTMLIFrameElement>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [showSplit, setShowSplit] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState(true);
  const barChosen = useRef(false);
  const chooseBar = (show: boolean) => { barChosen.current = true; setBar(show); if (!show) setShowSplit(false); };
  const game = games?.find(g => g.id === id);
  const url = game ? safeUrl(game.url) : null;
  const { playing, report } = usePlaying(frame, url);
  const line = useMemo(() => ancestors(game, games ?? []), [game, games]);
  const [claim, setClaim] = useState<Claim>('unclaimed');
  // a game that goes quiet keeps the owner it named
  useEffect(() => { if (report) setClaim(claimOf(game?.owner, report, line.map(g => g.owner))); }, [report, game?.owner, line]);
  const counting = playing && claim !== 'taken' && !!pass && !!game?.open && busy !== 'settling';

  useEffect(() => { if (url && game?.open) void openPass(); }, [url, game?.open, openPass]);
  useEffect(() => {
    if (!counting) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const t = performance.now();
      // a sleeping laptop is not a playing one
      addPlay(id, Math.min((t - last) / 1000, 2));
      last = t;
    }, 1000);
    return () => clearInterval(timer);
  }, [counting, id, addPlay]);
  // once the game is really being played the bar leaves by itself; after that it is the player's choice
  useEffect(() => {
    if (!counting || barChosen.current) return;
    const timer = setTimeout(() => { barChosen.current = true; setBar(false); setShowSplit(false); }, BAR_LEAVES_AFTER_MS);
    return () => clearTimeout(timer);
  }, [counting]);
  useEffect(() => {
    const timer = setInterval(() => void save(), SAVE_EVERY_MS);
    return () => { clearInterval(timer); void save(); };
  }, [save]);

  if (gamesError || (games && !url)) {
    return (
      <main className="grid min-h-dvh place-content-center gap-6 p-6 text-center">
        <h1 className="text-4xl">{gamesError ? 'Stellar did not answer' : 'This game cannot be opened'}</h1>
        <p className="text-quiet">{gamesError ?? 'It may not exist, or its link is not a secure one.'}</p>
        <LinkButton href="#/" look="plain" className="justify-self-center">All games</LinkButton>
      </main>
    );
  }

  const { shares } = pass ? splitPass(pass.paid, pass.feeBps, plays) : { shares: [] };
  const mine = shares.find(s => s.game === id);
  const status = !game ? 'Loading' : !game.open ? 'Not earning' : claim === 'taken' ? 'Not counted' : receipt ? 'Settled' : !pass ? (busy === 'opening' || !error ? (walletName ? `Approve ${PASS_XLM} XLM for a pass in ${walletName}` : `Paying ${PASS_XLM} test XLM for your pass`) : 'No pass') : busy === 'saving' ? 'Saving to Stellar' : counting ? 'Counting' : 'Paused';

  return (
    <div ref={page} className="relative flex h-dvh flex-col bg-[#0b0f17] text-white">
      {!bar && (
        <button onClick={() => chooseBar(true)} aria-label="Show the pass bar" title="Show the pass bar" className="absolute left-1/2 top-0 z-20 flex h-5 w-16 -translate-x-1/2 items-center justify-center gap-1.5 rounded-b-xl bg-black/50 opacity-50 transition-[opacity,height] hover:h-8 hover:opacity-100 focus-visible:h-8 focus-visible:opacity-100 pointer-coarse:h-8">
          <span className="size-2 rounded-full" style={{ background: counting ? tone(id) : '#94a3b8' }} /><ChevronDown size={16} aria-hidden />
        </button>
      )}
      <header hidden={!bar} className="relative flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-4 border-b border-white/15 px-4 py-2.5">
        <a href="#/" className="flex items-center gap-2 rounded-full py-1 pr-2 font-semibold hover:text-amber"><ArrowLeft size={20} aria-hidden />Games</a>
        <h1 className="max-w-[40vw] truncate text-lg max-sm:sr-only">{game?.title}</h1>
        {url && <span className="flex items-center gap-1.5 text-sm text-slate-300 max-lg:hidden" title={claim === 'verified' ? 'The game itself names the account that listed it' : 'Where this game is hosted'}>{claim === 'verified' && <BadgeCheck size={16} className="text-mint" aria-label="Verified maker," />}{new URL(url).host}</span>}
        {!!line.length && <a href={`#/remix/${line[0].id}`} className="rounded-full border border-white/30 px-3 py-0.5 text-sm hover:text-amber max-lg:hidden">Remix of {line[0].title}</a>}
        <p className="flex items-center gap-2 text-sm text-slate-300" role="status">
          {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <span className="size-3 rounded-full" style={{ background: counting ? tone(id) : '#64748b' }} />}{status}
        </p>
        <button onClick={() => setShowSplit(v => !v)} aria-expanded={showSplit} className="ml-auto flex items-center gap-3 rounded-full px-2 py-1 hover:bg-white/10">
          <span className="hidden text-sm tabular-nums text-slate-300 sm:inline">{duration(plays.get(id) ?? 0)} here, {dollars(mine?.amount ?? 0n)}</span>
          <SplitBar shares={shares} games={games} legend={false} className="w-20 sm:w-52" />
        </button>
        <Button className="h-10! px-5! text-sm" busy={busy === 'settling'} disabled={!pass || !shares.length || !!busy} onClick={async () => { document.exitPointerLock?.(); if (document.fullscreenElement) await document.exitFullscreen(); setReceipt(await settle()); }}>Settle</Button>
        <button onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void page.current?.requestFullscreen().catch(() => {}); }} aria-label="Full screen" title="Full screen" className="grid size-11 place-items-center rounded-full hover:bg-white/10 max-sm:hidden"><Maximize size={18} aria-hidden /></button>
        <button onClick={() => chooseBar(false)} className="flex h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold hover:bg-white/10"><ChevronUp size={18} aria-hidden />Hide</button>
        {showSplit && (
          <div className="absolute right-4 top-full z-10 mt-2 w-[min(92vw,24rem)] animate-pop-in rounded-3xl border-2 border-ink bg-paper p-5 text-ink">
            <h2 className="mb-4 text-xl">Your pass right now</h2>
            {shares.length ? <SplitBar shares={shares} games={games} /> : <p className="text-quiet">Start playing and your split appears here.</p>}
            <p className="mt-4 text-sm text-quiet">Nothing is paid until you settle. Play another game and the split changes.</p>
          </div>
        )}
      </header>
      {error && (
        <div role="alert" className={`${bar ? '' : 'absolute inset-x-0 top-0 z-30 '}flex items-center gap-4 bg-[#fecdd3] px-4 py-2 text-sm font-semibold text-ink`}>{error}
          <button className="ml-auto underline" onClick={() => { clearError(); if (!pass) void openPass(); }}>{pass ? 'Dismiss' : 'Try again'}</button>
        </div>
      )}
      {claim === 'taken' && <div role="alert" className="bg-amber px-4 py-2 text-sm font-semibold text-ink">This game names a different owner than the account that listed it here, so your playtime is not counted and your pass will not pay this listing. A copy earns here only when it is published as a remix.</div>}
      {url && <GameFrame ref={frame} url={url} title={game!.title} className="w-full grow" />}
      {receipt && <ReceiptDialog receipt={receipt} games={games} onClose={() => { setReceipt(null); location.hash = '#/'; }} />}
    </div>
  );
}
