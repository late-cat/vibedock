import { ChevronRight, ExternalLink, Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '../player';
import { WALLETS, type WalletId } from '../wallets';
import { Note } from './ui';

const TONE: Record<WalletId, string> = { freighter: '#8b5cf6', xbull: '#fbbf24', albedo: '#60a5fa' };
type Step = { id: WalletId; at: 'address' | 'message' } | null;

/** The card that lists the wallets. Pick one, approve it in the wallet, and the card closes. */
export function WalletDialog() {
  const { connectWallet, chooseWallet } = usePlayer();
  const ref = useRef<HTMLDialogElement>(null);
  const open = useRef(true);
  const [installed, setInstalled] = useState<Partial<Record<WalletId, boolean>>>({});
  const [step, setStep] = useState<Step>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    open.current = true;
    if (!ref.current?.open) ref.current?.showModal();
    ref.current?.querySelector('h2')?.focus();
    for (const w of WALLETS) w.installed().catch(() => false).then(ok => setInstalled(s => ({ ...s, [w.id]: ok })));
    return () => { open.current = false; };
  }, []);

  const pick = async (id: WalletId) => {
    setStep({ id, at: 'address' }); setError(null);
    try {
      await connectWallet(id, () => setStep({ id, at: 'message' }));
      chooseWallet(false);
    } catch (e) { if (open.current) { setError((e as Error).message); setStep(null); } }
  };

  return (
    <dialog ref={ref} onClose={() => chooseWallet(false)} onClick={e => { if (e.target === ref.current) ref.current?.close(); }} aria-labelledby="wallet-title" className="m-auto w-[min(92vw,26rem)] animate-pop-in rounded-3xl border-2 border-ink bg-paper p-0 text-ink shadow-[8px_8px_0_0_var(--color-violet)] backdrop:bg-ink/60">
      <div className="p-6">
        <div className="flex items-center">
          <h2 id="wallet-title" tabIndex={-1} className="text-2xl outline-none">Connect a wallet</h2>
          <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="-mr-2 ml-auto grid size-11 place-items-center rounded-full hover:bg-amber"><X size={20} aria-hidden /></button>
        </div>
        <p className="mt-1 text-sm text-quiet">Set it to Test Net first.</p>
        <ul className="mt-5 grid gap-3">
          {WALLETS.map(w => {
            const busy = step?.id === w.id;
            const missing = installed[w.id] === false;
            const about = busy ? (step.at === 'address' ? `Approve Playsplit in ${w.name}` : `Now sign the message in ${w.name}`) : missing ? 'Not installed in this browser' : w.about;
            const row = 'flex w-full items-center gap-4 rounded-2xl border-2 border-ink bg-white p-3 text-left transition-colors hover:bg-amber disabled:hover:bg-white';
            const inside = (
              <>
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink font-heading text-lg font-extrabold" style={{ background: TONE[w.id] }}>{w.name[0].toUpperCase()}</span>
                <span className="min-w-0 grow"><b className="block font-heading text-lg leading-tight">{w.name}</b><span className="text-sm text-quiet" role={busy ? 'status' : undefined}>{about}</span></span>
                {busy ? <Loader2 size={20} className="shrink-0 animate-spin" aria-hidden /> : missing ? <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">Install<ExternalLink size={16} aria-hidden /></span> : <ChevronRight size={20} className="shrink-0" aria-hidden />}
              </>
            );
            return <li key={w.id}>{missing ? <a href={w.site} target="_blank" rel="noreferrer" className={row}>{inside}</a> : <button type="button" disabled={!!step} onClick={() => pick(w.id)} className={`${row} ${step && !busy ? 'opacity-50' : ''}`}>{inside}</button>}</li>;
          })}
        </ul>
        {error && <div className="mt-4"><Note>{error}</Note></div>}
        <p className="mt-5 text-sm text-quiet">No wallet? You can still play. This browser makes a test account for you.</p>
      </div>
    </dialog>
  );
}
