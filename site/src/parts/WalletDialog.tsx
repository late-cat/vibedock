import { ChevronRight, ExternalLink, Fingerprint, Loader2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '../player';
import { canPasskey, WALLETS, type WalletId } from '../wallets';
import { Note } from './ui';

const TONE: Record<WalletId, string> = { passkey: '#34d399', freighter: '#8b5cf6', xbull: '#fbbf24', albedo: '#60a5fa' };
const ROW = 'flex w-full items-center gap-4 rounded-2xl border-2 border-ink bg-white p-3 text-left transition-colors hover:bg-amber disabled:hover:bg-white';
type Step = { id: WalletId; at: 'address' | 'message' } | null;

/** The card that lists the wallets. Pick one, approve it in the wallet, and the card closes. */
export function WalletDialog() {
  const { connectWallet, connectPasskey, chooseWallet } = usePlayer();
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
    void import('../passkey'); // ready before the click, because some browsers open the passkey window only right after one
    return () => { open.current = false; };
  }, []);

  const pick = async (id: WalletId, elsewhere = false) => {
    setStep({ id, at: 'address' }); setError(null);
    try {
      await (id === 'passkey' ? connectPasskey(elsewhere) : connectWallet(id, () => setStep({ id, at: 'message' })));
      chooseWallet(false);
    } catch (e) { if (open.current) { setError((e as Error).message); setStep(null); } }
  };

  return (
    <dialog ref={ref} onClose={() => chooseWallet(false)} onClick={e => { if (e.target === ref.current) ref.current?.close(); }} aria-labelledby="wallet-title" className="m-auto w-[min(92vw,26rem)] animate-pop-in rounded-3xl border-2 border-ink bg-paper p-0 text-ink shadow-[8px_8px_0_0_var(--color-violet)] backdrop:bg-ink/60">
      <div className="p-6">
        <div className="flex items-center">
          <h2 id="wallet-title" tabIndex={-1} className="text-2xl outline-none">Choose your wallet</h2>
          <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="-mr-2 ml-auto grid size-11 place-items-center rounded-full hover:bg-amber"><X size={20} aria-hidden /></button>
        </div>
        {canPasskey() && <>
          <h3 className="mt-5 text-lg">New here? Make a wallet</h3>
          <button type="button" disabled={!!step} onClick={() => pick('passkey')} className={`mt-2 ${ROW} ${step && step.id !== 'passkey' ? 'opacity-50' : ''}`}>
            <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink" style={{ background: TONE.passkey }}><Fingerprint size={22} /></span>
            <span className="min-w-0 grow"><b className="block font-heading text-lg leading-tight">Passkey wallet</b><span className="text-sm text-quiet" role={step?.id === 'passkey' ? 'status' : undefined}>{step?.id === 'passkey' ? 'Approve it on this device. Then it takes about 10 seconds' : 'A new Stellar wallet that opens with your fingerprint or face. Nothing to install'}</span></span>
            {step?.id === 'passkey' ? <Loader2 size={20} className="shrink-0 animate-spin" aria-hidden /> : <ChevronRight size={20} className="shrink-0" aria-hidden />}
          </button>
          <button type="button" disabled={!!step} onClick={() => pick('passkey', true)} className="mt-1 min-h-11 text-sm font-semibold text-violet-deep disabled:opacity-50">I already made one on another device</button>
        </>}
        <h3 className="mt-4 text-lg">Have a Stellar wallet? Connect it</h3>
        <p className="text-sm text-quiet">Set it to Test Net first.</p>
        <ul className="mt-2 grid gap-3">
          {WALLETS.map(w => {
            const busy = step?.id === w.id;
            const missing = installed[w.id] === false;
            const about = busy ? (step.at === 'address' ? `Approve VibeDock in ${w.name}` : `Now sign the message in ${w.name}`) : missing ? 'Not installed in this browser' : w.about;
            const inside = (
              <>
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-ink font-heading text-lg font-extrabold" style={{ background: TONE[w.id] }}>{w.name[0].toUpperCase()}</span>
                <span className="min-w-0 grow"><b className="block font-heading text-lg leading-tight">{w.name}</b><span className="text-sm text-quiet" role={busy ? 'status' : undefined}>{about}</span></span>
                {busy ? <Loader2 size={20} className="shrink-0 animate-spin" aria-hidden /> : missing ? <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">Install<ExternalLink size={16} aria-hidden /></span> : <ChevronRight size={20} className="shrink-0" aria-hidden />}
              </>
            );
            return <li key={w.id}>{missing ? <a href={w.site} target="_blank" rel="noreferrer" className={ROW}>{inside}</a> : <button type="button" disabled={!!step} onClick={() => pick(w.id)} className={`${ROW} ${step && !busy ? 'opacity-50' : ''}`}>{inside}</button>}</li>;
          })}
        </ul>
        {error && <div className="mt-4"><Note>{error}</Note></div>}
        <p className="mt-5 text-sm text-quiet">Whichever you choose pays for your games, by the minute, and gets back what you do not use.</p>
      </div>
    </dialog>
  );
}
