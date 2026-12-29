import { Check, CircleDashed } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { notAGame, short } from '../format';
import { usePlayer } from '../player';
import { claimOf, useKit } from '../kit';
import { CopyButton } from './CopyButton';
import { GameFrame } from './GameFrame';
import { Button } from './ui';
import { PASSKEY } from '../wallets';

/** The kit speaks as the page starts to load, so a game that has said nothing by now is not going to. */
const PATIENCE_MS = 15_000;

/** Runs a game exactly as players will get it, and shows what VibeDock hears from it, before anything is signed. */
export function TestRun({ url, owner, onNamed }: { url: string | null; owner?: string; onNamed: (url: string, owner: string | null) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [seen, setSeen] = useState(false);
  const [late, setLate] = useState(false);
  const { wallet, walletName, chooseWallet } = usePlayer();
  const { report, spoken } = useKit(frame, running);
  const [named, setNamed] = useState<string | null>(null);
  useEffect(() => { if (running && running !== url) setRunning(null); }, [running, url]);
  useEffect(() => {
    setSeen(false); setNamed(null); setLate(false);
    if (!running) return;
    const timer = setTimeout(() => setLate(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [running]);
  useEffect(() => {
    if (!report) return;
    setNamed(report.owner);
    onNamed(running!, report.owner);
    if (report.playing) setSeen(true);
  }, [report, running, onNamed]);

  const claim = claimOf(owner, spoken ? { playing: false, owner: named } : null);
  const snippet = `<script src="${location.origin}/kit.js" data-owner="${owner ?? 'YOUR_ADDRESS'}"></script>`;
  const checked = claim === 'verified';
  const wrong = url && notAGame(url);
  const missing = late && !spoken;
  return (
    <section className="rounded-3xl border-2 border-ink bg-white p-5">
      <h2 className="text-xl">Prove it is yours</h2>
      <p className="mt-2 text-sm text-quiet">Anybody can paste a link to your game. Only you can put a line inside it. That line carries your address, so the money can only come to you.</p>
      <ol className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
        <Step n={1} title="Copy your line">
          {wallet ? <p className="mt-1 text-sm text-quiet">It carries the address of your {walletName === PASSKEY ? 'passkey account' : `${walletName} wallet`}, <b className="text-ink">{short(wallet.address)}</b>.</p> : (
            <div className="mt-2 rounded-2xl border-2 border-ink bg-amber p-3 text-sm">
              <p><b>Connect your wallet first.</b> The line carries its address, so that what your game earns goes there.</p>
              <Button type="button" look="plain" className="mt-3 h-11! px-5!" onClick={() => chooseWallet(true)}>Connect wallet</Button>
            </div>
          )}
          {wallet && <><pre className="mt-2 whitespace-pre-wrap rounded-2xl bg-ink p-3 text-xs text-white [overflow-wrap:anywhere]" tabIndex={0}>{snippet}</pre>
          <CopyButton text={snippet} className="mt-1 inline-flex min-h-11 items-center gap-2 font-semibold text-violet-deep">Copy the line</CopyButton></>}
        </Step>
        <Step n={2} title="Paste it into your game">
          <p className="mt-1 text-sm text-quiet">Open your game’s <code>index.html</code>, paste it right under <code>{'<title>'}</code>, and put the game online again the way you always do. Nothing else changes.</p>
        </Step>
        <Step n={3} title="Check it" done={checked}>
          <p className="mt-1 text-sm text-quiet">{url ? 'We open your game here and look for the line. It costs nothing and publishes nothing.' : 'Fill in the game link first. Then we open your game here and look for the line.'}</p>
          <Button type="button" look="plain" className="mt-3 h-11! px-5!" disabled={!url || !!wrong || !wallet} onClick={() => setRunning(running ? null : url)}>{running ? 'Stop' : 'Check my game'}</Button>
          {wrong && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{wrong}</p>}
        </Step>
      </ol>
      {running && (
        <>
          <p role="status" className={`mt-4 rounded-2xl border-2 border-ink p-3 font-semibold ${checked ? 'bg-mint' : missing || claim === 'taken' || (spoken && !named) ? 'bg-[#fecdd3]' : 'bg-white'}`}>
            {checked ? 'Found it. This game is yours, and you can publish.'
              : claim === 'taken' ? `The line in this game carries another address, ${short(named!)}. Put yours in, and check again.`
                : spoken ? 'The line is there, but without your address. Copy it again from step 1.' : missing ? 'We did not find your line.' : 'Looking for your line'}
          </p>
          <GameFrame ref={frame} url={running} title="Your game, being checked" className="mt-4 aspect-video w-full rounded-2xl bg-ink" />
          {missing && <div className="mt-3 text-sm">
            <p className="font-semibold">Look at the box above.</p>
            <ul className="mt-2 grid list-disc gap-2 pl-5 text-quiet">
              <li><b className="text-ink">You see your game.</b> The line is not in it yet, or the new version is not online yet. Do steps 1 and 2, put the game online again, then press Stop and check again.</li>
              <li><b className="text-ink">You see another page.</b> The link does not lead to the game itself. Use the address where the game opens on its own.</li>
              <li><b className="text-ink">It is empty or shows an error.</b> The host does not let other sites show the game. Remove its <code>X-Frame-Options</code> header, or host the game on GitHub Pages, Vercel or Netlify.</li>
            </ul>
          </div>}
          {spoken && <>
            <h3 className="mt-4 text-base">See when players pay</h3>
            <ul className="mt-2 grid gap-2 text-sm" aria-live="polite">
              <Line done={seen}>{seen ? 'It counts while your game is open' : 'Click in the box above, and it should count'}</Line>
            </ul>
          </>}
        </>
      )}
      <details className="mt-5 border-t-2 border-line pt-4">
        <summary className="font-semibold text-violet-deep">Two extras, if you want them</summary>
        <ul className="mt-3 grid gap-3 text-sm text-quiet">
          <li><b className="text-ink">Free pauses.</b> Players pay while your game is on screen and in use. If your game can pause, make that free: add <code className="[overflow-wrap:anywhere]">{'<script>VibeDock.init({ isPlaying: () => game.state !== "paused" })</script>'}</code> with your game’s own check.</li>
          <li><b className="text-ink">Only on VibeDock.</b> Add the word <code>data-only</code> inside the line, and your game’s own address sends people here instead of playing for free.</li>
        </ul>
      </details>
    </section>
  );
}

const Step = ({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) => (
  <li className="flex gap-3">
    <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink font-heading font-bold ${done ? 'bg-mint' : 'bg-amber'}`}>{done ? <Check size={18} strokeWidth={3} /> : n}</span>
    <div className="min-w-0 grow"><h3 className="text-lg">{title}</h3>{children}</div>
  </li>
);

const Line = ({ done, children }: { done: boolean; children: React.ReactNode }) => (
  <li className="flex items-start gap-2">
    <span className="sr-only">{done ? 'Passed:' : 'Not yet:'}</span>
    {done ? <Check size={18} strokeWidth={3} className="shrink-0 text-emerald-700" aria-hidden /> : <CircleDashed size={18} className="shrink-0 text-quiet" aria-hidden />}
    <span>{children}</span>
  </li>
);
