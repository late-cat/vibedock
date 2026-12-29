import { Loader2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { PASS_XLM, PER_MINUTE } from '../chain';
import { dollars } from '../format';
import { useCover } from '../useCover';
import { Button, LinkButton } from './ui';

/** What stands between a visitor and a game until a pass is open: nobody plays without one, and nobody pays without knowing. */
export type Gate = 'start' | 'waiting' | 'opening' | 'used-up' | 'finishing' | 'taken' | 'unproven' | 'closed';

const STOPS: Partial<Record<Gate, [title: string, why: string]>> = {
  taken: ['This game cannot be played here', 'It names somebody else as its owner, so whoever listed it cannot earn from it. You were not charged.'],
  unproven: ['This game cannot be played here', 'It does not say who made it, so whoever listed it cannot earn from it. You were not charged.'],
  closed: ['This game is not published right now', 'Its maker has taken it down for a while.'],
};

export function PassGate({ gate, title, cover, walletName, onStart, onFinish }: { gate: Gate; title: string; cover: string; walletName: string | null; onStart: () => void; onFinish: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  const stop = STOPS[gate], picture = useCover(cover);
  const wait = gate === 'waiting' ? 'Loading the game' : gate === 'opening' ? (walletName ? `Approve ${PASS_XLM} test XLM in ${walletName}` : `Putting ${PASS_XLM} test XLM on your pass`) : gate === 'finishing' ? 'Paying the makers and sending the rest back' : null;
  return (
    <div className="absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-[#0b0f17] p-4">
      {/* the game loads behind this, but nothing of it shows or answers until the pass is open */}
      {picture && <img src={picture} alt="" referrerPolicy="no-referrer" className="pointer-events-none absolute inset-0 size-full object-cover opacity-35" onError={e => { e.currentTarget.hidden = true; }} />}
      <div ref={box} tabIndex={-1} role="region" aria-label="Your pass" className="relative w-full max-w-md rounded-3xl border-2 border-ink bg-paper p-7 text-ink shadow-[6px_6px_0_var(--color-mint)] outline-none">
        {stop ? <><h2 className="text-3xl">{stop[0]}</h2><p className="mt-3 text-quiet">{stop[1]}</p><LinkButton href="#/games" className="mt-6">All games</LinkButton></>
          : gate === 'used-up' ? <><h2 className="text-3xl">Your pass is used up</h2><p className="mt-3 text-quiet">You played everything on it. Finish it to pay the makers, then start a new one to go on.</p><Button className="mt-6" onClick={onFinish}>Finish</Button></>
          : gate === 'finishing' ? <h2 className="text-2xl">Finishing your pass</h2>
          : <>
            <h2 className="text-3xl">Play {title}</h2>
            <p className="mt-2 text-lg"><b>{dollars(PER_MINUTE)} a minute</b>, from the moment your pass opens.</p>
            <ol className="mt-5 grid gap-2.5 border-y-2 border-dashed border-line py-4">
              <li className="flex justify-between gap-4"><span>Goes on your pass</span><b className="tabular-nums">{PASS_XLM} test XLM, $5</b></li>
              <li className="flex justify-between gap-4"><span>While you pause or step away</span><b>Not charged</b></li>
              <li className="flex justify-between gap-4"><span>What you do not use</span><b>Comes back to you</b></li>
            </ol>
            <p className="mt-4 text-sm text-quiet">{walletName ? `${walletName} asks you to approve it.` : 'No wallet connected, so we give you a test account with free test money. It has no real value.'}</p>
            {gate === 'start' && <Button className="mt-5 w-full" onClick={onStart}>{walletName ? `Pay ${PASS_XLM} test XLM and play` : 'Start with free test money'}</Button>}
          </>}
        {wait && <p role="status" className="mt-5 flex min-h-12 items-center gap-3 font-semibold"><Loader2 size={20} className="shrink-0 animate-spin" aria-hidden /><span>{wait}{gate === 'opening' && <span className="block text-sm font-normal text-quiet">{walletName ? 'After you approve, it' : 'It'} usually takes about 15 seconds.</span>}</span></p>}
      </div>
    </div>
  );
}
