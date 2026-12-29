import { Check, Copy, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { accountUrl, isAddress, PASS_XLM, readHoldings, txUrl, type Holdings } from '../chain';
import { short, xlm } from '../format';
import { Button, Card, LinkButton, Note, Out } from '../parts/ui';
import { usePlayer } from '../player';

export function Wallet() {
  const { wallet, chooseWallet } = usePlayer();
  if (wallet) return <Connected />;
  return (
    <div className="mx-auto max-w-xl pt-20 text-center">
      <h1 className="text-5xl">No wallet connected</h1>
      <p className="mt-5 text-lg text-quiet">Connect one to see its balance, pay for passes with it and receive what your games earn.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-4"><Button onClick={() => chooseWallet(true)}>Connect wallet</Button><LinkButton href="#/games" look="plain">See the games</LinkButton></div>
      <p className="mt-6 text-sm text-quiet">This is Stellar’s test network, so the XLM is free. No wallet yet? Make one with your fingerprint.</p>
    </div>
  );
}

function Connected() {
  const { wallet, walletName, disconnectWallet } = usePlayer();
  const me = wallet!;
  const [holdings, setHoldings] = useState<Holdings | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [funding, setFunding] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try { setHoldings(await readHoldings(me.address)); setError(null); } catch (e) { setError((e as Error).message); }
  }, [me]);
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 10_000);
    return () => clearInterval(timer);
  }, [load]);

  const fund = async () => {
    setFunding(true);
    try { await me.ready(); await load(); } catch (e) { setError((e as Error).message); } finally { setFunding(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(me.address); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { setError('The browser did not allow copying.'); }
  };

  return (
    <div className="pt-14">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="mr-auto text-5xl">Your wallet</h1>
        <Button look="plain" onClick={disconnectWallet}>Disconnect</Button>
      </div>
      <div className="mt-8 grid items-start gap-7 lg:grid-cols-2">
        <Card pop="var(--color-violet)" className="p-7">
          <p className="flex items-center gap-2 font-semibold"><span className="size-3 rounded-full border-2 border-ink bg-mint" />{walletName}, Test Net</p>
          <p className="mt-6 text-quiet">Balance</p>
          <p className="mt-1 font-heading text-5xl font-extrabold tabular-nums sm:text-6xl" aria-live="polite">{holdings === undefined ? '…' : xlm(holdings?.xlm ?? '0')} <span className="text-2xl">XLM</span></p>
          <p className="mt-2 text-quiet">A pass costs {PASS_XLM} XLM. What your games earn comes back here as XLM.</p>
          {holdings === null && <div className="mt-5 grid gap-3"><p>This account is new to Test Net. Fill it with free test XLM to start.</p><Button busy={funding} onClick={fund} className="justify-self-start">Get free test XLM</Button></div>}
          {error && <div className="mt-5"><Note>{error}</Note></div>}
          <p className="mt-6 text-quiet">Address</p>
          <p className="mt-1 text-sm font-semibold [overflow-wrap:anywhere]">{me.address}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Button look="plain" onClick={copy}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? 'Copied' : 'Copy'}</Button>
            <Out href={accountUrl(me.address)}>See it on Stellar</Out>
          </div>
        </Card>
        <Send max={holdings?.xlm} onSent={load} />
      </div>
    </div>
  );
}

type State = { at: 'idle' } | { at: 'sending' } | { at: 'sent'; tx: string; what: string } | { at: 'failed'; why: string };

function Send({ max, onSent }: { max?: string; onSent(): Promise<void> }) {
  const { wallet, games } = usePlayer();
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('10');
  const [state, setState] = useState<State>({ at: 'idle' });
  const makers = (games ?? []).filter(g => g.open && !g.hidden && g.owner !== wallet!.address).slice(0, 6);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const fail = (why: string) => setState({ at: 'failed', why });
    if (!isAddress(to)) return fail('That is not a Stellar address. It starts with G or C and has 56 characters.');
    if (to === wallet!.address) return fail('That is your own address.');
    if (!/^\d+(\.\d{1,7})?$/.test(amount) || !(Number(amount) > 0)) return fail('Enter an amount above 0, with up to 7 decimals.');
    if (max && Number(amount) > Number(max)) return fail(`You have ${xlm(max)} XLM.`);
    setState({ at: 'sending' });
    try {
      const tx = await wallet!.sendXlm(to, amount);
      setState({ at: 'sent', tx, what: `${amount} XLM sent to ${short(to)}.` });
      await onSent();
    } catch (err) { fail((err as Error).message); }
  };

  return (
    <Card pop="var(--color-pink)" className="p-7">
      <h2 className="text-3xl">Tip a maker</h2>
      <p className="mt-2 text-quiet">Send test XLM straight to somebody whose game you liked, or to any Stellar address.</p>
      {makers.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {makers.map(g => <button key={g.id} type="button" aria-pressed={to === g.owner} onClick={() => setTo(g.owner)} className="min-h-11 rounded-full border-2 border-ink px-4 text-sm font-semibold hover:bg-amber">{g.title}</button>)}
        </div>
      )}
      <form onSubmit={submit} noValidate className="mt-5 grid gap-5">
        <label className="block"><span className="font-heading text-lg font-bold">To</span><input className="field mt-2" value={to} onChange={e => setTo(e.target.value.trim())} placeholder="Stellar address, G… or C…" autoComplete="off" spellCheck={false} /></label>
        <label className="block"><span className="font-heading text-lg font-bold">Amount in XLM</span><input className="field mt-2" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value.trim())} /></label>
        <Button busy={state.at === 'sending'} className="justify-self-start">Send</Button>
      </form>
      <div className="mt-5" aria-live="polite">
        {state.at === 'sending' && <p className="flex items-center gap-2 text-quiet"><Loader2 size={16} className="animate-spin" aria-hidden />Approve it first. Then Stellar takes about five seconds.</p>}
        {state.at === 'failed' && <Note>{state.why}</Note>}
        {state.at === 'sent' && <Note kind="good">{state.what} <Out href={txUrl(state.tx)}>Transaction {state.tx.slice(0, 8)}…</Out></Note>}
      </div>
    </Card>
  );
}
