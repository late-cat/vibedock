import { Loader2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { PASS_XLM, PER_MINUTE } from '../chain';
import { dollars, xlm } from '../format';
import { PASSKEY } from '../wallets';
import { useCover } from '../useCover';
import { usePlayer } from '../player';
import { useHoldings } from '../useHoldings';
import { AddMoney } from './AddMoney';
import { Button, LinkButton, Note } from './ui';

/** What a wallet's own account has to keep for itself, and for the network fee. */
const ROOM_XLM = 3;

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
  const { chooseWallet, wallet } = usePlayer();
  const { holdings, error, load } = useHoldings(wallet?.address);
  const enough = !!holdings && Number(holdings.xlm) >= PASS_XLM + (wallet?.isPasskey ? 0 : ROOM_XLM);
  const stop = STOPS[gate], picture = useCover(cover);
  const wait = gate === 'waiting' ? 'Loading the game' : gate === 'opening' ? (walletName ? `Approve ${PASS_XLM} test XLM ${walletName === PASSKEY ? 'with your passkey' : `in ${walletName}`}` : 'Opening your pass') : gate === 'finishing' ? 'Paying the makers and sending the rest back' : null;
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
              {holdings && <li className="flex justify-between gap-4"><span>In your {walletName === PASSKEY ? 'passkey wallet' : 'wallet'}</span><b className="tabular-nums">{xlm(holdings.xlm)} test XLM</b></li>}
              <li className="flex justify-between gap-4"><span>Goes on your pass</span><b className="tabular-nums">{PASS_XLM} test XLM, $5</b></li>
              <li className="flex justify-between gap-4"><span>While you pause or step away</span><b>Not charged</b></li>
              <li className="flex justify-between gap-4"><span>What you do not use</span><b>Comes back to you</b></li>
            </ol>
            {!wallet ? <>
              <p className="mt-4 text-sm text-quiet">It runs on Stellar’s test network, so you pay with free test XLM. No wallet yet? Make one here with your fingerprint.</p>
              {gate === 'start' && <Button className="mt-5 w-full" onClick={() => chooseWallet(true)}>Connect a wallet to play</Button>}
            </> : gate === 'start' && (enough ? <>
              <p className="mt-4 text-sm text-quiet">{walletName === PASSKEY ? 'Your device asks for your fingerprint, face or screen lock.' : `${walletName} asks you to approve it.`}</p>
              <Button className="mt-5 w-full" onClick={onStart}>Pay {PASS_XLM} test XLM and play</Button>
            </> : holdings === undefined ? error ? <div className="mt-4"><Note>{error}</Note></div> : <p role="status" className="mt-4 text-quiet">Reading your balance</p> : <div className="mt-4">
              <h3 className="mb-3 text-xl">{holdings ? `This pass takes ${PASS_XLM} test XLM` : walletName === PASSKEY ? 'Your new wallet is ready, and empty' : 'This wallet is empty'}</h3>
              <AddMoney account={wallet} holdings={holdings} onAdded={load} />
            </div>)}
          </>}
        {wait && <p role="status" className="mt-5 flex min-h-12 items-center gap-3 font-semibold"><Loader2 size={20} className="shrink-0 animate-spin" aria-hidden /><span>{wait}{gate === 'opening' && <span className="block text-sm font-normal text-quiet">After you approve, it usually takes about 15 seconds.</span>}</span></p>}
      </div>
    </div>
  );
}
