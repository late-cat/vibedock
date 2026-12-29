import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { accountUrl, readEarned, readPayouts, txUrl, type Game, type Payout } from '../chain';
import { ago, dollars, duration, short, tone } from '../format';
import { gameStats, payoutsCsv, shareOf } from '../stats';
import { CopyButton } from '../parts/CopyButton';
import { Button, Card, LinkButton, Note, Out } from '../parts/ui';
import { usePlayer } from '../player';

const action = 'inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-semibold text-violet-deep hover:bg-amber disabled:opacity-50';

export function Creator() {
  const { owner: account, account: browserKey, wallet, games, importSecret, reloadGames } = usePlayer();
  const [earned, setEarned] = useState<bigint | null>(null);
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paid, setPaid] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!account) return;
    try { const [e, p] = await Promise.all([readEarned(account.address), readPayouts(true)]); setEarned(e); setPayouts(p); } catch { setError('Stellar testnet did not answer. Please reload.'); }
  }, [account]);
  useEffect(() => { void load(); }, [load]);

  const mine = (games ?? []).filter(g => account && (g.owner === account.address || g.splits.some(s => s.to === account.address)));
  const rows = (payouts ?? []).filter(p => mine.some(g => g.id === p.game));

  const download = () => {
    const file = URL.createObjectURL(new Blob([payoutsCsv(rows, mine, account!.address)], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: file, download: 'playsplit-payouts.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(file), 1000);
  };

  const withdraw = async () => {
    setBusy(true); setError(null);
    try { setPaid(await account!.withdraw()); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const toggle = async (g: Game) => {
    setToggling(g.id); setError(null);
    try { await account!.setOpen(g, !g.open); await reloadGames(); } catch (e) { setError((e as Error).message); } finally { setToggling(null); }
  };

  return (
    <div className="pt-14">
      <h1 className="text-5xl">Earnings</h1>
      <div className="mt-8 grid gap-7 lg:grid-cols-[1fr_1.4fr]">
        <Card pop="var(--color-mint)" className="self-start p-7">
          <p className="text-quiet">Ready to withdraw</p>
          <p className="mt-1 font-heading text-6xl font-extrabold tabular-nums">{account && earned === null ? '…' : dollars(earned ?? 0n)}</p>
          <Button className="mt-6 w-full" busy={busy} disabled={!earned} onClick={withdraw}>Withdraw</Button>
          <div className="mt-4 grid gap-3">
            {paid && <Note kind="good">Sent to your account. <Out href={txUrl(paid)}>See it on Stellar</Out></Note>}
            {error && <Note>{error}</Note>}
          </div>
          {account && <p className="mt-4 text-sm text-quiet">Account <Out href={accountUrl(account.address)}>{short(account.address)}</Out></p>}
        </Card>
        <div>
          <h2 className="text-2xl">Your games</h2>
          {!mine.length && <div className="mt-4 rounded-3xl border-2 border-dashed border-ink/40 p-7"><p className="text-quiet">Games you publish, or have a share in, show up here with what they earned.</p><LinkButton href="#/publish" className="mt-5">Publish a game</LinkButton></div>}
          <ul className="mt-4 grid gap-4">
            {mine.map(g => {
              const { passes, players, seconds, earned: got } = gameStats(rows, g.id);
              const share = shareOf(g, account!.address) / 100;
              return (
                <li key={g.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl border-2 border-ink bg-white p-5">
                  <span className="size-5 rounded-full border-2 border-ink" style={{ background: tone(g.id) }} />
                  <a href={`#/play/${g.id}`} className="font-heading text-xl font-bold underline-offset-4 hover:underline">{g.title}</a>
                  <span className="text-sm text-quiet">You get {share}%{!g.open && ', closed'}</span>
                  <span className="ml-auto text-right"><b className="font-heading text-xl tabular-nums">{payouts ? dollars(got) : '…'}</b><span className="block text-sm text-quiet">whole game, last 7 days</span></span>
                  <p className="w-full text-sm text-quiet">{!payouts ? 'Reading the last 7 days' : passes ? `${players} ${players === 1 ? 'player' : 'players'}, ${passes} ${passes === 1 ? 'pass' : 'passes'}, ${duration(seconds)} played` : 'No settled passes yet this week'}</p>
                  <div className="-mx-3 flex w-full flex-wrap">
                    {g.owner === account!.address && <a href={`#/edit/${g.id}`} className={action}>Edit</a>}
                    <CopyButton text={`${location.origin}/#/play/${g.id}`} className={action}>Copy link</CopyButton>
                    {g.owner === account!.address && <button type="button" disabled={toggling !== null} onClick={() => toggle(g)} className={action}>{toggling === g.id ? 'Saving' : g.open ? 'Close' : 'Reopen'}</button>}
                  </div>
                </li>
              );
            })}
          </ul>
          {rows.length > 0 && (
            <><div className="mt-10 flex flex-wrap items-center gap-3"><h2 className="text-2xl">Recent payouts</h2><button type="button" onClick={download} className={`${action} ml-auto`}><Download size={18} aria-hidden />Download CSV</button></div>
              <ul className="mt-4 divide-y-2 divide-line">
                {rows.slice(0, 12).map((r, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-x-4 py-1"><span className="font-semibold">{games!.find(g => g.id === r.game)!.title}</span><span className="text-quiet">{duration(r.seconds)}, {ago(r.at)}</span><span className="ml-auto font-bold tabular-nums">{dollars(r.amount)}</span><Out href={txUrl(r.tx)}>Proof</Out></li>
                ))}
              </ul></>
          )}
        </div>
      </div>
      <Key secret={browserKey?.secret} wallet={!!wallet} onImport={importSecret} />
    </div>
  );
}

/** The account is a key in this browser, so its owner must be able to keep it and move it. */
function Key({ secret, wallet, onImport }: { secret?: string | null; wallet: boolean; onImport(s: string): void }) {
  const [shown, setShown] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <details className="mt-14 rounded-3xl border-2 border-ink bg-white p-6">
      <summary className="font-heading text-lg font-bold">Back up or move this browser’s key</summary>
      <p className="mt-3 max-w-2xl text-quiet">{wallet ? 'Your wallet holds your games and earnings. This key only signs your playtime.' : 'Your account is a testnet key kept only in this browser. Save it somewhere if you want to keep your earnings, or connect a wallet.'} Never paste a key that holds real money.</p>
      {secret && <div className="mt-4 flex flex-wrap items-center gap-4"><Button look="plain" onClick={() => setShown(v => !v)}>{shown ? 'Hide key' : 'Show key'}</Button>{shown && <code className="[overflow-wrap:anywhere]">{secret}</code>}</div>}
      <form className="mt-5 flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); try { onImport(text); setText(''); setError(null); } catch { setError('That is not a Stellar secret key. It starts with S.'); } }}>
        <input className="field max-w-md" type="password" autoComplete="off" aria-label="Secret key to use here" placeholder="Secret key from another browser" value={text} onChange={e => setText(e.target.value)} />
        <Button look="plain" disabled={!text}>Use this key</Button>
      </form>
      {error && <div className="mt-3"><Note>{error}</Note></div>}
    </details>
  );
}
