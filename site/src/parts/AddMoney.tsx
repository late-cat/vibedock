import { useEffect, useState } from 'react';
import { Account, type Holdings } from '../chain';
import { short } from '../format';
import { WALLETS, walletError, type Wallet } from '../wallets';
import { Button, Note } from './ui';

const MOVE_XLM = 100;

/** Puts XLM in an account: from a wallet the player already has, or free from Stellar's test network if the account is new. */
export function AddMoney({ account, holdings, onAdded }: { account: Account; holdings: Holdings; onAdded(): Promise<void> }) {
  const [here, setHere] = useState<Wallet[]>([]);
  const [from, setFrom] = useState<{ wallet: Wallet; address: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    for (const w of WALLETS) w.installed().catch(() => false).then(ok => { if (live && ok) setHere(h => WALLETS.filter(x => x === w || h.includes(x))); });
    return () => { live = false; };
  }, []);
  const run = async (what: string, work: () => Promise<unknown>) => {
    setBusy(what); setError(null);
    try { await work(); } catch (e) { setError(walletError(e).message); } finally { setBusy(null); }
  };
  return (
    <div className="grid gap-4">
      {holdings === null && <div>
        <Button type="button" className="w-full" busy={busy === 'free'} disabled={!!busy} onClick={() => run('free', async () => { await account.fund(); await onAdded(); })}>Get free test XLM</Button>
        <p className="mt-2 text-sm text-quiet">A gift from Stellar’s test network. It is play money, and it goes into your wallet.</p>
      </div>}
      {/* only a passkey's account is filled from another wallet: the others are that wallet */}
      {account.isPasskey && here.length > 0 && <div>
        <p className="font-semibold">{holdings === null ? 'Or move some from a wallet you have' : 'Move some from a wallet you have'}</p>
        {from ? <>
          <Button type="button" look="plain" className="mt-2 w-full" busy={busy === 'move'} disabled={!!busy} onClick={() => run('move', async () => { await Account.fromWallet(from.wallet, from.address).sendXlm(account.address, String(MOVE_XLM)); await onAdded(); })}>Move {MOVE_XLM} test XLM</Button>
          <p className="mt-2 text-sm text-quiet">From {short(from.address)} in {from.wallet.name}. You approve it there once. After that, your fingerprint is enough.</p>
        </> : <div className="mt-2 flex flex-wrap gap-2">{here.map(w => <Button key={w.id} type="button" look="plain" className="h-11! px-4! text-sm" busy={busy === w.id} disabled={!!busy} onClick={() => run(w.id, async () => setFrom({ wallet: w, address: await w.connect() }))}>{w.name}</Button>)}</div>}
      </div>}
      {error && <Note>{error}</Note>}
    </div>
  );
}
