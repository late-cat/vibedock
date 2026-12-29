import { Check, CircleDashed, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { short } from '../format';
import { claimOf, useKit } from '../kit';
import { CopyButton } from './CopyButton';
import { GameFrame } from './GameFrame';
import { Button } from './ui';

type State = 'yes' | 'no' | 'waiting';

/** Runs a game exactly as players will get it, and shows what Playsplit hears from it, before anything is signed. */
export function TestRun({ url, owner, paidOwners }: { url: string | null; owner?: string; paidOwners: string[] }) {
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
    setSeen(s => ({ playing: s.playing || report.playing, stopped: s.stopped || !report.playing }));
  }, [report]);

  const claim = claimOf(owner, spoken ? { playing: false, owner: named } : null, paidOwners);
  const snippet = `<script src="/kit.js"></script>\n<script>\n  Playsplit.init({\n    owner: '${owner ?? 'YOUR_ADDRESS'}',\n    isPlaying: () => game.state === 'playing',\n  });\n</script>`;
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
            <Line state={spoken ? 'yes' : 'waiting'}>{spoken ? 'The kit is talking to Playsplit' : 'Waiting for the kit. Without it, time counts while the game has focus'}</Line>
            <Line state={seen.playing ? 'yes' : 'waiting'}>{seen.playing ? 'It said when you were playing' : 'Start a round, and it should say you are playing'}</Line>
            <Line state={seen.stopped ? 'yes' : 'waiting'}>{seen.stopped ? 'It said when you were not playing' : 'Open a menu or pause, and it should say you stopped'}</Line>
            <Line state={claim === 'verified' || claim === 'remix' ? 'yes' : claim === 'taken' ? 'no' : 'waiting'}>{claim === 'verified' ? 'It names you as its owner' : claim === 'remix' ? 'It names the original’s owner, who your remix pays' : claim === 'taken' ? `It names ${short(named!)} as its owner, not you. Its playtime would not count, unless you publish it as a remix of that game` : 'It names no owner yet, so somebody else could list it too'}</Line>
          </ul>
        </>
      )}
      <details className="mt-4">
        <summary className="font-semibold text-violet-deep">Add the kit to your game</summary>
        <p className="mt-3 text-sm text-quiet">Save <a className="font-semibold text-violet-deep underline" href="/kit.js" download>kit.js</a> next to your game and add this to its page. Naming yourself as owner means a copy of your listing by anybody else earns nothing here.</p>
        <pre className="mt-3 overflow-x-auto rounded-2xl bg-ink p-4 text-sm text-white" tabIndex={0}>{snippet}</pre>
        <CopyButton text={snippet} className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-violet-deep">Copy the code</CopyButton>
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
