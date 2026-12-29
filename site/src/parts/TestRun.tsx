import { Check, CircleDashed, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { short } from '../format';
import { claimOf, useKit } from '../kit';
import { CopyButton } from './CopyButton';
import { GameFrame } from './GameFrame';
import { Button } from './ui';

type State = 'yes' | 'no' | 'waiting';

/** Runs a game exactly as players will get it, and shows what VibeDock hears from it, before anything is signed. */
export function TestRun({ url, owner, onNamed }: { url: string | null; owner?: string; onNamed: (url: string, owner: string | null) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [seen, setSeen] = useState({ playing: false, stopped: false });
  const { report, spoken } = useKit(frame, running);
  const [named, setNamed] = useState<string | null>(null);
  useEffect(() => { if (running && running !== url) setRunning(null); }, [running, url]);
  useEffect(() => { setSeen({ playing: false, stopped: false }); setNamed(null); }, [running]);
  useEffect(() => {
    if (!report) return;
    setNamed(report.owner);
    onNamed(running!, report.owner);
    setSeen(s => ({ playing: s.playing || report.playing, stopped: s.stopped || !report.playing }));
  }, [report, running, onNamed]);

  const claim = claimOf(owner, spoken ? { playing: false, owner: named } : null);
  const snippet = `<script src="${location.origin}/kit.js" data-owner="${owner ?? 'YOUR_ADDRESS'}"></script>`;
  return (
    <section className="rounded-3xl border-2 border-ink bg-white p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl">Test run</h2>
        <Button type="button" look="plain" className="ml-auto h-11! px-5!" disabled={!url} onClick={() => setRunning(running ? null : url)}>{running ? 'Stop' : 'Run my game'}</Button>
      </div>
      <p className="mt-2 text-sm text-quiet">See your game the way players will. This publishes nothing and costs nothing.</p>
      {running && (
        <>
          <GameFrame ref={frame} url={running} title="Your game, test run" className="mt-4 aspect-video w-full rounded-2xl bg-ink" />
          <p className="mt-3 text-sm">If the box stays empty or shows an error, your host does not allow the game to be framed. Remove its <code>X-Frame-Options</code> header.</p>
          <ul className="mt-3 grid gap-2 text-sm" aria-live="polite">
            <Line state={spoken ? 'yes' : 'waiting'}>{spoken ? 'Your game is talking to VibeDock' : 'Waiting for the line below to answer. A game without it cannot earn'}</Line>
            <Line state={seen.playing ? 'yes' : 'waiting'}>{seen.playing ? 'It said when you were playing' : 'Start a round, and it should say you are playing'}</Line>
            <Line state={seen.stopped ? 'yes' : 'waiting'}>{seen.stopped ? 'It said when you were not playing' : 'Open a menu or pause, and it should say you stopped'}</Line>
            <Line state={claim === 'verified' ? 'yes' : claim === 'taken' ? 'no' : 'waiting'}>{claim === 'verified' ? 'It names you as its owner' : claim === 'taken' ? `It names ${short(named!)} as its owner, not you. It cannot earn for you. If this is your remix, put your own address in it` : 'It has to name your address, which proves the game is yours'}</Line>
          </ul>
        </>
      )}
      <details className="mt-4" open={claim !== 'verified'}>
        <summary className="font-semibold text-violet-deep">Add one line to your game</summary>
        <p className="mt-3 text-sm text-quiet">Paste this into your game’s main page, right after its title, and put the game online again. It carries your address, which proves the game is yours. Nothing else in the game changes.</p>
        <pre className="mt-3 whitespace-pre-wrap rounded-2xl bg-ink p-4 text-sm text-white [overflow-wrap:anywhere]" tabIndex={0}>{snippet}</pre>
        <CopyButton text={snippet} className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-violet-deep">Copy the line</CopyButton>
        <ul className="mt-2 grid gap-2 text-sm text-quiet">
          <li><b className="text-ink">Free menus:</b> without more, time counts while your game is on screen and in use. Add <code className="[overflow-wrap:anywhere]">{'<script>VibeDock.init({ isPlaying: () => game.state === "playing" })</script>'}</code> with your game’s own check, and menus cost nothing.</li>
          <li><b className="text-ink">Only on VibeDock:</b> add the word <code>data-only</code> inside the tag, and your game’s own address sends people here instead of playing for free.</li>
        </ul>
      </details>
    </section>
  );
}

const Line = ({ state, children }: { state: State; children: React.ReactNode }) => (
  <li className="flex items-start gap-2">
    <span className="sr-only">{state === 'yes' ? 'Passed:' : state === 'no' ? 'Problem:' : 'Not yet:'}</span>
    {state === 'yes' ? <Check size={18} strokeWidth={3} className="shrink-0 text-emerald-700" aria-hidden /> : state === 'no' ? <X size={18} strokeWidth={3} className="shrink-0 text-red-700" aria-hidden /> : <CircleDashed size={18} className="shrink-0 text-quiet" aria-hidden />}
    <span>{children}</span>
  </li>
);
