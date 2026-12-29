import { ChevronDown, Download } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { accountUrl, readEarned, readPayouts, txUrl, type Game, type Payout } from '../chain';
import { asXlm, dollars, duration, short } from '../format';
import { gameStats, makerStats, payoutsCsv, shareOf } from '../stats';
import { CopyButton } from '../parts/CopyButton';
import { DashboardTop } from '../parts/DashboardTop';
import { Cover } from '../parts/GameCard';
import { PayoutList } from '../parts/PayoutList';
import { Button, Card, Chip, LinkButton, Note, Out } from '../parts/ui';
import { usePlayer } from '../player';

const action = 'inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-semibold text-violet-deep hover:bg-amber disabled:opacity-50';
type Show = 'all' | 'published' | 'unpublished';
const ROWS = 10;

export function Creator() {
  const { owner: account, account: browserKey, wallet, games, importSecret, reloadGames } = usePlayer();
  const [earned, setEarned] = useState<bigint | null>(null);
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paid, setPaid] = useState<string | null>(null);
  const [show, setShow] = useState<Show>('all');
  const [only, setOnly] = useState(0);
  const [room, setRoom] = useState(ROWS);

  const load = useCallback(async () => {
    if (!account) return;
    try { const [e, p] = await Promise.all([readEarned(account.address), readPayouts(true)]); setEarned(e); setPayouts(p); } catch { setError('Stellar testnet did not answer. Please reload.'); }
    // the list may have grown since the site was opened, from another tab or by another member of a team
    await reloadGames();
  }, [account, reloadGames]);
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 20_000);
    return () => clearInterval(timer);
  }, [load]);

  const me = account?.address ?? '';
  const mine = useMemo(() => (games ?? []).filter(g => me && (g.owner === me || shareOf(g, me) > 0)), [games, me]);
  const rows = useMemo(() => { const ids = new Set(mine.map(g => g.id)); return (payouts ?? []).filter(p => ids.has(p.game) || ids.has(p.from ?? 0)); }, [mine, payouts]);
  const week = useMemo(() => makerStats(rows, mine, me), [rows, mine, me]);
  const listed = useMemo(() => mine.filter(g => show === 'all' || g.open === (show === 'published')).map(game => ({ game, stats: gameStats(rows, game.id) }))
    .sort((a, b) => (a.stats.earned === b.stats.earned ? b.game.id - a.game.id : a.stats.earned < b.stats.earned ? 1 : -1)), [mine, rows, show]);
  const shown = only ? rows.filter(r => r.game === only || r.from === only) : rows;

  const download = () => {
    const file = URL.createObjectURL(new Blob([payoutsCsv(rows, mine, me)], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: file, download: 'vibedock-payouts.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(file), 1000);
  };

  const withdraw = async () => {
    setBusy(true); setError(null); setPaid(null);
    try { setPaid(await account!.withdraw()); await load(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const toggle = async (g: Game) => {
    setToggling(g.id); setError(null);
    try { await account!.setOpen(g, !g.open); await reloadGames(); } catch (e) { setError((e as Error).message); } finally { setToggling(null); }
  };

  const live = mine.filter(g => g.open).length;
  const tiles: [string, string][] = [['your part, last 7 days', dollars(week.total)], ['players', String(week.players)], ['played', duration(week.seconds)], ['games published', String(live)]];
  return (
    <div className="pt-14">
      <DashboardTop side="Publishing">{mine.some(g => g.owner === me) && <CopyButton text={`${location.origin}/#/maker/${me}`} className={action}>Copy link to your page</CopyButton>}<LinkButton href="#/publish">Publish a game</LinkButton></DashboardTop>
      <div className="mt-8 grid gap-7 lg:grid-cols-[1fr_1.7fr]">
        <Card pop="var(--color-mint)" className="p-7">
          <p className="text-quiet">Ready to withdraw</p>
          <p className="mt-1 font-heading text-6xl font-extrabold tabular-nums">{account && earned === null ? '…' : dollars(earned ?? 0n)}</p>
          <p className="mt-1 text-quiet">{asXlm(earned ?? 0n)}</p>
          <Button className="mt-6 w-full" busy={busy} disabled={!earned} onClick={withdraw}>Withdraw as XLM</Button>
          {paid && <div className="mt-4"><Note kind="good">The XLM is in your account. <Out href={txUrl(paid)}>See it on Stellar</Out></Note></div>}
          {account && <p className="mt-4 text-sm text-quiet">Account <Out href={accountUrl(me)}>{short(me)}</Out></p>}
        </Card>
        <Card className="flex flex-col p-7">
          <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">{tiles.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end"><dt className="text-sm text-quiet">{label}</dt><dd className="font-heading text-3xl font-extrabold tabular-nums">{payouts || !account ? value : '…'}</dd></div>)}</dl>
          <Days days={week.days} />
        </Card>
      </div>
      {error && <div className="mt-6"><Note>{error}</Note></div>}

      <div className="mt-14 flex flex-wrap items-center gap-3"><h2 className="mr-auto text-3xl max-sm:w-full">Your games</h2>
        {mine.length > 1 && ([['all', `All ${mine.length}`], ['published', `Published ${live}`], ['unpublished', `Unpublished ${mine.length - live}`]] as [Show, string][]).map(([k, label]) => <Chip key={k} on={show === k} onClick={() => setShow(k)}>{label}</Chip>)}
      </div>
      {!mine.length && <div className="mt-5 rounded-3xl border-2 border-dashed border-ink/40 p-7">{games ? <><p className="font-heading text-xl font-bold">You have not published a game yet</p><p className="mt-1 text-quiet">The games on the home page belong to the people who published them. Publish one {wallet ? 'with this wallet' : 'here'} and it shows up with its players, playtime and earnings.</p></> : <p className="text-quiet">Reading the list from Stellar…</p>}</div>}
      <ul className="mt-5 grid gap-4">
        {listed.map(({ game: g, stats }) => (
          <li key={g.id} className="rounded-3xl border-2 border-ink bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <a href={`#/play/${g.id}`} tabIndex={-1} aria-hidden className={g.open ? '' : 'opacity-45 grayscale'}><Cover game={g} className="aspect-video w-32 rounded-xl border-2 border-ink [&>span]:text-sm" /></a>
              <div className="min-w-0 grow basis-52">
                <a href={`#/play/${g.id}`} className="font-heading text-xl font-bold underline-offset-4 [overflow-wrap:anywhere] hover:underline">{g.title}</a>
                <p className="flex items-center gap-2 text-sm font-semibold"><span className="size-3 rounded-full border-2 border-ink" style={{ background: g.open ? 'var(--color-mint)' : 'white' }} />{g.open ? 'Published' : 'Unpublished'}{g.owner !== me && <span className="font-normal text-quiet">you are on the team</span>}</p>
              </div>
              <div className="flex w-full justify-between gap-5 sm:w-auto"><Figure label="players" value={payouts && String(stats.players)} /><Figure label="played" value={payouts && duration(stats.seconds)} /><Figure label="earned, 7 days" value={payouts && dollars(stats.earned)} strong /></div>
            </div>
            <div className="mt-2 flex flex-wrap items-start">
              <details className="order-last w-full sm:order-none sm:w-auto sm:grow sm:basis-80 open:basis-full!">
                <summary className="inline-flex min-h-11 items-center gap-1.5 font-semibold"><ChevronDown size={18} aria-hidden className="transition-transform [[open]>summary>&]:rotate-180" />Breakdown</summary>
                <Breakdown game={g} stats={stats} me={me} games={games!} />
              </details>
              <span className="ml-auto flex flex-wrap">{g.owner === me && <a href={`#/edit/${g.id}`} className={action}>Edit</a>}
              <CopyButton text={`${location.origin}/#/play/${g.id}`} className={action}>Copy link</CopyButton>
              {g.owner === me && <button type="button" disabled={toggling !== null} onClick={() => toggle(g)} className={action}>{toggling === g.id ? 'Saving' : g.open ? 'Unpublish' : 'Publish again'}</button>}</span>
            </div>
          </li>
        ))}
      </ul>
      {mine.length > 0 && !rows.length && payouts && <p className="mt-6 text-quiet">No payouts in the last 7 days. A game is paid when its player settles their pass, or after 30 days if they never do.</p>}

      {rows.length > 0 && (
        <section aria-labelledby="mine-paid" className="mt-14">
          <div className="flex flex-wrap items-center gap-3"><h2 id="mine-paid" className="mr-auto text-3xl">Payouts</h2>
            {mine.length > 1 && <select aria-label="Show payouts of" className="field w-auto! max-w-full py-2!" value={only} onChange={e => { setOnly(Number(e.target.value)); setRoom(ROWS); }}><option value={0}>All your games</option>{mine.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select>}
            <button type="button" onClick={download} className={action}><Download size={18} aria-hidden />Download CSV</button></div>
          {shown.length ? <PayoutList rows={shown.slice(0, room)} mine={mine} /> : <p className="mt-6 text-quiet">Nothing for this game in the last 7 days.</p>}
          {shown.length > room && <div className="mt-6 text-center"><Button look="plain" onClick={() => setRoom(room + ROWS)}>Show more, {shown.length - room} left</Button></div>}
        </section>
      )}
      <Key secret={browserKey?.secret} wallet={!!wallet} onImport={importSecret} />
    </div>
  );
}

const Figure = ({ label, value, strong }: { label: string; value: string | null; strong?: boolean }) => (
  <p className="min-w-16 sm:text-right"><b className={`font-heading tabular-nums ${strong ? 'text-2xl' : 'text-lg'}`}>{value ?? '…'}</b><span className="block text-sm text-quiet">{label}</span></p>
);

/** Where a game's money came from this week, and who it belongs to. */
function Breakdown({ game, stats, me, games }: { game: Game; stats: ReturnType<typeof gameStats>; me: string; games: Game[] }) {
  const parent = games.find(g => g.id === game.parent?.game);
  const line = (label: ReactNode, amount: bigint, key?: string, bold = false) => <p key={key} className={`flex gap-4 py-1.5 ${bold ? 'border-t-2 border-line font-bold' : ''}`}><span className="min-w-0 [overflow-wrap:anywhere]">{label}</span><span className="ml-auto tabular-nums">{amount < 0n ? `−${dollars(-amount)}` : dollars(amount)}</span></p>;
  return (
    <div className="grid gap-x-10 gap-y-5 pb-3 pt-2 md:grid-cols-2">
      <div><h3 className="mb-1 text-base">Where it came from</h3>
        {line(`Players, ${stats.passes} ${stats.passes === 1 ? 'pass' : 'passes'}`, stats.fromPlay)}
        {(game.royaltyBps > 0 || stats.royalties > 0n) && line(`Royalties from remixes, now at ${game.royaltyBps / 100}%`, stats.royalties)}
        {game.parent && line(`Royalty to ${parent?.title ?? 'the original'}, ${game.parent.bps / 100}%`, -stats.paidUp)}
        {line('Stayed with the game', stats.earned, undefined, true)}
      </div>
      <div><h3 className="mb-1 text-base">Who gets it</h3>
        {game.splits.map((s, i) => line(`${s.to === me ? 'You' : short(s.to)}, ${s.bps / 100}%`, (stats.earned * BigInt(s.bps)) / 10_000n, String(i)))}
        <p className="mt-1 text-sm text-quiet">At today’s shares.</p>
      </div>
    </div>
  );
}

function Days({ days }: { days: { day: string; amount: bigint }[] }) {
  const top = days.reduce((m, d) => (d.amount > m ? d.amount : m), 1n);
  const name = (day: string) => new Date(`${day}T12:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  return (
    <ol aria-label="Your part by day" className="mt-8 grid grow grid-cols-7 items-end gap-2 sm:gap-4">
      {days.map(d => (
        <li key={d.day} className="text-center text-sm">
          <span className="block h-5 text-xs font-semibold tabular-nums">{d.amount > 0n && dollars(d.amount)}</span>
          <span aria-hidden className="flex h-24 items-end border-b-2 border-ink">{d.amount > 0n && <span className="block w-full rounded-t-lg border-2 border-b-0 border-ink bg-violet" style={{ height: `${Math.max(6, (Number(d.amount) / Number(top)) * 100)}%` }} />}</span>
          <span className="mt-1 block text-quiet">{name(d.day)}</span>
        </li>
      ))}
    </ol>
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
