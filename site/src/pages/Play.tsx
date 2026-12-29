import { ArrowLeft, BadgeCheck, ChevronDown, ChevronUp, Loader2, Maximize } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { claimOf, useKit, type Claim } from '../kit';
import { ancestors } from '../lineage';
import { GameFrame } from '../parts/GameFrame';
import { PassGate, type Gate } from '../parts/PassGate';
import { ReceiptDialog } from '../parts/ReceiptDialog';
import { SplitBar } from '../parts/SplitBar';
import { Button, LinkButton } from '../parts/ui';
import { dollars, fine, safeUrl } from '../format';
import { usePlayer, type Receipt } from '../player';
import { lengthOf, splitPass } from '../split';

const SAVE_EVERY_MS = 120_000;
const BAR_LEAVES_AFTER_MS = 4_000;

// the biggest games need this long before their kit can speak
const SILENT_AFTER_MS = 45_000;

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
  const { report, spoken } = useKit(frame, url);
  const line = useMemo(() => ancestors(game, games ?? []), [game, games]);
  const [claim, setClaim] = useState<Claim>('unproven');
  const [silent, setSilent] = useState(false);
  useEffect(() => {
    if (!url || spoken) return setSilent(false);
    const timer = setTimeout(() => setSilent(true), SILENT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [url, spoken]);
  const proven = claim === 'verified', refused = !proven && (spoken ? !!report : silent);
  // a game that goes quiet keeps the owner it named
  useEffect(() => { if (report) setClaim(claimOf(game?.owner, report)); }, [report, game?.owner]);
  const played = [...plays.values()].reduce((n, x) => n + x, 0);
  const counting = !!report?.playing && proven && !!pass && !!game?.open && busy !== 'settling' && played < lengthOf(pass);

  // the player says yes first, and even then no money moves for a game that has not shown whose it is
  const [agreed, setAgreed] = useState(false);
  useEffect(() => { if (agreed && proven && game?.open) { setAgreed(false); void openPass(); } }, [agreed, proven, game?.open, openPass]);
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
  // the keyboard belongs to the game as soon as the pass is open
  useEffect(() => { if (pass) frame.current?.focus(); }, [!!pass]);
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
        <LinkButton href="#/games" look="plain" className="justify-self-center">All games</LinkButton>
      </main>
    );
  }

  const { shares, used, refund } = pass ? splitPass(pass, plays) : { shares: [], used: 0n, refund: 0n };
  const usedUp = !!pass && refund === 0n;
  const status = !game ? 'Loading' : receipt ? 'Finished' : !game.open || refused ? 'Not charged' : busy === 'opening' ? 'Starting your pass' : busy === 'settling' ? 'Finishing' : !pass ? 'No pass yet' : usedUp ? 'Pass used up' : counting ? 'Playing' : spoken ? 'Paused, not charging' : 'Loading, not charging';
  const gate: Gate | null = !game || receipt ? null : !game.open ? 'closed' : refused ? (claim === 'taken' ? 'taken' : 'unproven') : busy === 'settling' ? 'finishing' : usedUp ? 'used-up'
    : pass ? null : busy === 'opening' ? 'opening' : agreed ? 'waiting' : 'start';
  const light = <span className={`size-3 shrink-0 rounded-full ${counting ? 'animate-pulse' : ''}`} style={{ background: counting ? 'var(--color-mint)' : '#94a3b8' }} />;
  const meter = <span className="tabular-nums"><b className={counting ? 'text-mint' : undefined}>{fine(used)}</b> used, {fine(refund)} left</span>;
  const finish = async () => {
    document.exitPointerLock?.();
    if (document.fullscreenElement) await document.exitFullscreen();
    setReceipt(await settle());
  };

  return (
    <div ref={page} className="relative flex h-dvh flex-col bg-[#0b0f17] text-white">
      {!bar && (
        <button onClick={() => chooseBar(true)} aria-label={`${status}. ${fine(used)} used, ${fine(refund)} left. Show the pass bar`} title="Show the pass bar" className="absolute left-1/2 top-0 z-20 flex h-9 -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-b-2xl bg-black/75 px-4 text-sm hover:bg-black">
          {light}{pass && !usedUp ? meter : status}<ChevronDown size={16} aria-hidden />
        </button>
      )}
      <header hidden={!bar} className="relative flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-4 border-b border-white/15 px-4 py-2.5">
        <a href="#/games" className="flex items-center gap-2 rounded-full py-1 pr-2 font-semibold hover:text-amber"><ArrowLeft size={20} aria-hidden />Games</a>
        <h1 className="flex max-w-[40vw] items-center gap-1.5 truncate text-lg max-sm:sr-only">{game?.title}{claim === 'verified' && <BadgeCheck size={18} className="shrink-0 text-mint" aria-label="Verified maker" />}</h1>
        {!!line.length && <a href={`#/remix/${line[0].id}`} className="rounded-full border border-white/30 px-3 py-0.5 text-sm hover:text-amber max-lg:hidden">Remix of {line[0].title}</a>}
        <p className="flex items-center gap-2 text-sm text-slate-300" role="status">
          {busy === 'opening' || busy === 'settling' ? <Loader2 size={14} className="animate-spin" aria-hidden /> : light}{status}
        </p>
        {pass && <button onClick={() => setShowSplit(v => !v)} aria-expanded={showSplit} title="Where it goes" className="ml-auto rounded-full border border-white/30 px-4 py-1.5 text-sm hover:bg-white/10">{meter}</button>}
        <Button className={`h-10! px-5! text-sm ${pass ? '' : 'ml-auto'}`} busy={busy === 'settling'} disabled={!pass || !!busy} onClick={finish}>Finish</Button>
        <button onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void page.current?.requestFullscreen().catch(() => {}); }} aria-label="Full screen" title="Full screen" className="grid size-11 place-items-center rounded-full hover:bg-white/10 max-sm:hidden"><Maximize size={18} aria-hidden /></button>
        <button onClick={() => chooseBar(false)} className="flex h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold hover:bg-white/10"><ChevronUp size={18} aria-hidden />Hide</button>
        {showSplit && pass && (
          <div className="absolute right-4 top-full z-10 mt-2 w-[min(92vw,24rem)] animate-pop-in rounded-3xl border-2 border-ink bg-paper p-5 text-ink">
            <h2 className="mb-4 text-xl">If you finish now</h2>
            {shares.length ? <SplitBar shares={shares} games={games} /> : <p className="text-quiet">Nothing played yet, so everything goes back to you.</p>}
            <p className="mt-4 flex border-t-2 border-dashed border-line pt-3 font-semibold">Back to you<span className="ml-auto tabular-nums">{fine(refund)}</span></p>
            <p className="mt-2 text-sm text-quiet">{dollars(pass.perMinute)} a minute in every game. Pauses are free.</p>
          </div>
        )}
      </header>
      {error && (
        <div role="alert" className={`${bar ? '' : 'absolute inset-x-0 top-0 z-30 '}flex items-center gap-4 bg-[#fecdd3] px-4 py-2 text-sm font-semibold text-ink`}>{error}
          <button className="ml-auto underline" onClick={clearError}>Dismiss</button>
        </div>
      )}
      {url && (
        <div className="relative flex min-h-0 grow">
          <div className="flex grow" inert={!!gate}><GameFrame ref={frame} url={url} title={game!.title} className="w-full grow" /></div>
          {gate && <PassGate gate={gate} title={game!.title} cover={game!.cover} walletName={walletName} onStart={() => { clearError(); setAgreed(true); }} onFinish={finish} />}
        </div>
      )}
      {receipt && <ReceiptDialog receipt={receipt} games={games} onClose={() => { setReceipt(null); location.hash = '#/games'; }} />}
    </div>
  );
}
