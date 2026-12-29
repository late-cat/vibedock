import { Check, ChevronDown, Download } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { allPasses, onTheWay, playByDay, visitsTo, visitStats } from '../activity';
import { payoutsIn, readEarned, txUrl, type Account, type ChainEvent, type Game } from '../chain';
import { ago, asXlm, dollars, duration, short, tone } from '../format';
import { AccountBar } from '../parts/AccountBar';
import { AgentPrompt } from '../parts/AgentPrompt';
import { BrowserKey } from '../parts/BrowserKey';
import { CopyButton } from '../parts/CopyButton';
import { DashboardTop } from '../parts/DashboardTop';
import { DayChart } from '../parts/DayChart';
import { Cover } from '../parts/GameCard';
import { PayoutList } from '../parts/PayoutList';
import { Tiles } from '../parts/Tiles';
import { Button, Card, Chip, LinkButton, Note, Out } from '../parts/ui';
import { Welcome } from '../parts/Welcome';
import { usePlayer } from '../player';
import { saveCsv } from '../save';
import { gameStats, makerStats, payoutsCsv, shareOf } from '../stats';
import { useEvents } from '../useEvents';

const action = 'inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-semibold text-violet-deep hover:bg-amber disabled:opacity-50';
type Show = 'all' | 'published' | 'unpublished';
type Metric = 'earned' | 'time' | 'players';
const METRICS: [Metric, string][] = [['earned', 'Earnings'], ['time', 'Playtime'], ['players', 'Players']];
const ROWS = 10;

export function Creator() {
  const { wallet, account: browserKey, games, reloadGames } = usePlayer();
  const { events, failed, reload } = useEvents();
  const [viewKey, setViewKey] = useState(false);
  const [keyEarned, setKeyEarned] = useState(0n);
  // work done before connecting a wallet stays with the browser's own account, so it can still be reached
  const hasOlder = !!wallet && !!browserKey && (keyEarned > 0n || !!games?.some(g => partOf(g, browserKey.address)));
  const older = viewKey && hasOlder;
  const account = older ? browserKey : wallet ?? browserKey;
  useEffect(() => { if (wallet && browserKey) readEarned(browserKey.address).then(setKeyEarned, () => {}); }, [wallet, browserKey]);
  // the list may have grown since the site was opened, from another tab or by another member of a team
  useEffect(() => { if (events) void reloadGames(); }, [events, reloadGames]);

  return (
    <div className="pt-14">
      <DashboardTop side="Publishing">
        {account && games?.some(g => g.owner === account.address) && <CopyButton text={`${location.origin}/#/maker/${account.address}`} className={action}>Copy link to your page</CopyButton>}
        <LinkButton href="#/publish">Publish a game</LinkButton>
      </DashboardTop>
      {account ? (
        <>
          <AccountBar account={account} note={wallet && !older ? 'Owns your games and receives what they earn.' : undefined} />
          {hasOlder && <p className="mt-4 rounded-2xl border-2 border-ink bg-amber/40 px-5 py-1 text-sm font-semibold">{older ? 'This is the test account you used before connecting your wallet.' : 'The test account you used before connecting has games or earnings of its own.'} <button type="button" onClick={() => setViewKey(!older)} className="min-h-11 px-1 text-violet-deep underline underline-offset-2">{older ? 'Back to your wallet' : 'Open it'}</button></p>}
          {failed && <div className="mt-6"><Note>Stellar testnet did not answer. Trying again shortly.</Note></div>}
          <Books key={account.address} account={account} events={events} reload={reload} canEdit={!older} />
          <BrowserKey />
        </>
      ) : (
        <Welcome title="See what your games earn" text="Publish a web game from any host and follow it here: who plays, for how long, and what every minute pays you."
          steps={[['Connect a wallet', 'It owns your games and receives the money. You approve once, then again only when you publish or withdraw.'], ['Publish with one link', 'Title, link, picture. Or let your coding agent fill it in.'], ['Get paid by the minute', 'Players pay 10 cents a minute while they play. Withdraw your part as XLM whenever you like.']]}
          other={<LinkButton look="plain" href="#/publish">Try without a wallet</LinkButton>} />
      )}
    </div>
  );
}

const partOf = (g: Game, address: string) => g.owner === address || shareOf(g, address) > 0;

/** One account's games and money. */
function Books({ account, events, reload, canEdit }: { account: Account; events: ChainEvent[] | null; reload(): Promise<void>; canEdit: boolean }) {
  const { games, reloadGames, wallet } = usePlayer();
  const me = account.address;
  const [earned, setEarned] = useState<bigint | null>(null);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paid, setPaid] = useState<string | null>(null);
  const [show, setShow] = useState<Show>('all');
  const [metric, setMetric] = useState<Metric>('earned');
  const [only, setOnly] = useState(0);
  const [room, setRoom] = useState(ROWS);

  // the balance is asked again whenever there is news from the contract
  useEffect(() => { let live = true; readEarned(me).then(e => { if (live) setEarned(e); }, () => {}); return () => { live = false; }; }, [me, events]);

  const mine = useMemo(() => (games ?? []).filter(g => partOf(g, me)), [games, me]);
  const chosen = useMemo(() => (only ? mine.filter(g => g.id === only) : mine), [mine, only]);
  const payouts = useMemo(() => payoutsIn(events ?? []), [events]);
  const touching = (list: Game[]) => { const ids = new Set(list.map(g => g.id)); return payouts.filter(p => ids.has(p.game) || ids.has(p.from ?? 0)); };
  const rows = useMemo(() => touching(mine), [mine, payouts]);
  const shown = useMemo(() => touching(chosen), [chosen, payouts]);
  const visits = useMemo(() => visitsTo(events ?? [], new Set(mine.map(g => g.id))), [events, mine]);
  const week = useMemo(() => makerStats(shown, chosen, me), [shown, chosen, me]);
  const people = visitStats(only ? visits.filter(v => v.game === only) : visits);
  const coming = useMemo(() => onTheWay(events ?? [], games ?? [], me), [events, games, me]);
  const taken = useMemo(() => (events ?? []).filter(e => e.kind === 'withdrawn').filter(e => e.of === me).reverse(), [events, me]);
  const chart = useMemo(() => {
    if (metric === 'earned') return week.days.map(d => ({ day: d.day, value: Number(d.amount), text: dollars(d.amount) }));
    const ids = new Set(chosen.map(g => g.id));
    return playByDay(events ?? [], e => ids.has(e.game)).map(d => (metric === 'time' ? { day: d.day, value: d.seconds, text: duration(d.seconds) } : { day: d.day, value: d.players, text: String(d.players) }));
  }, [metric, week, chosen, events]);
  const listed = useMemo(() => mine.filter(g => show === 'all' || g.open === (show === 'published')).map(game => ({ game, stats: gameStats(rows, game.id), play: visitStats(visits.filter(v => v.game === game.id)) }))
    .sort((a, b) => (a.stats.earned === b.stats.earned ? b.game.id - a.game.id : a.stats.earned < b.stats.earned ? 1 : -1)), [mine, rows, visits, show]);
  // a wallet plays through a key in the browser, so its own visits are found through the passes it paid for
  const mineToo = useMemo(() => new Set(allPasses(events ?? []).filter(p => p.payer === me).map(p => p.player)), [events, me]);
  const isYou = (player: string) => player === me || mineToo.has(player);
  const title = (id: number) => games?.find(g => g.id === id)?.title ?? `Game ${id}`;

  const withdraw = async () => {
    setBusy(true); setError(null); setPaid(null);
    try { setPaid(await account.withdraw()); setEarned(await readEarned(me)); void reload(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const toggle = async (g: Game) => {
    setToggling(g.id); setError(null);
    try { await account.setOpen(g, !g.open); await reloadGames(); } catch (e) { setError((e as Error).message); } finally { setToggling(null); }
  };

  if (!games || !events) return <p className="mt-10 text-quiet" role="status">Reading your games from Stellar…</p>;
  if (!mine.length && !earned && !taken.length) return <FirstGame wallet={!!wallet} />;

  const live = mine.filter(g => g.open).length;
  const tiles: [string, string][] = [
    ['your part, 7 days', dollars(week.total)], ['players', String(people.players)], ['visits', String(people.visits)],
    ['played', duration(people.seconds)], ['average visit', duration(people.average)], ['players who came back', String(people.cameBack)],
  ];
  return (
    <>
      <div className="mt-7 grid items-start gap-7 lg:grid-cols-[1fr_1.7fr]">
        <Card pop="var(--color-mint)" className="p-7">
          <p className="text-quiet">Ready to withdraw</p>
          <p className="mt-1 font-heading text-6xl font-extrabold tabular-nums">{earned === null ? '…' : dollars(earned)}</p>
          <p className="mt-1 text-quiet">{asXlm(earned ?? 0n)}</p>
          <Button className="mt-6 w-full" busy={busy} disabled={!earned} onClick={withdraw}>Withdraw as XLM</Button>
          {paid && <div className="mt-4"><Note kind="good">The XLM is in your account. <Out href={txUrl(paid)}>See it on Stellar</Out></Note></div>}
          <dl className="mt-6 grid gap-3 border-t-2 border-line pt-5 text-sm">
            <div className="flex gap-4"><dt className="text-quiet">{coming.passes ? `On the way, from ${coming.passes} open ${coming.passes === 1 ? 'pass' : 'passes'}` : 'Nothing on the way: no open pass has played your games'}</dt>{coming.passes > 0 && <dd className="ml-auto font-bold tabular-nums">about {dollars(coming.amount)}</dd>}</div>
            {taken[0] && <div className="flex items-center gap-4"><dt className="text-quiet">Last withdrawal, {ago(taken[0].at)}</dt><dd className="ml-auto font-bold tabular-nums"><Out href={txUrl(taken[0].tx)}>{dollars(taken[0].amount)}</Out></dd></div>}
          </dl>
        </Card>
        <Card className="flex min-w-0 flex-col p-5 sm:p-7">
          <div className="mb-6 flex flex-wrap items-center gap-2">
            {METRICS.map(([k, label]) => <Chip key={k} on={metric === k} onClick={() => setMetric(k)}>{label}</Chip>)}
            {mine.length > 1 && <select aria-label="Show figures of" className="field w-auto! max-w-full py-2! sm:ml-auto" value={only} onChange={e => { setOnly(Number(e.target.value)); setRoom(ROWS); }}><option value={0}>All your games</option>{mine.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}</select>}
          </div>
          <DayChart label={`${METRICS.find(([k]) => k === metric)![1]} by day`} days={chart} />
          <Tiles tiles={tiles} className="mt-7 grid-cols-2 border-t-2 border-line pt-6 sm:grid-cols-3" />
        </Card>
      </div>
      {error && <div className="mt-6"><Note>{error}</Note></div>}

      <div className="mt-14 flex flex-wrap items-center gap-3"><h2 className="mr-auto text-3xl max-sm:w-full">Your games</h2>
        {mine.length > 1 && ([['all', `All ${mine.length}`], ['published', `Published ${live}`], ['unpublished', `Unpublished ${mine.length - live}`]] as [Show, string][]).map(([k, label]) => <Chip key={k} on={show === k} onClick={() => setShow(k)}>{label}</Chip>)}
      </div>
      {!mine.length && <p className="mt-5 text-quiet">This account has no games now.</p>}
      <ul className="mt-5 grid gap-4">
        {listed.map(({ game: g, stats, play }) => (
          <li key={g.id} className="rounded-3xl border-2 border-ink bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <a href={`#/play/${g.id}`} tabIndex={-1} aria-hidden className={g.open ? '' : 'opacity-45 grayscale'}><Cover game={g} className="aspect-video w-32 rounded-xl border-2 border-ink [&>span]:text-sm" /></a>
              <div className="min-w-0 grow basis-52">
                <a href={`#/play/${g.id}`} className="font-heading text-xl font-bold underline-offset-4 [overflow-wrap:anywhere] hover:underline">{g.title}</a>
                <p className="flex items-center gap-2 text-sm font-semibold"><span className="size-3 rounded-full border-2 border-ink" style={{ background: g.open ? 'var(--color-mint)' : 'white' }} />{g.open ? 'Published' : 'Unpublished'}{g.owner !== me && <span className="font-normal text-quiet">you are on the team</span>}</p>
              </div>
              <div className="flex w-full justify-between gap-5 sm:w-auto"><Figure label="players" value={String(play.players)} /><Figure label="played" value={duration(play.seconds)} /><Figure label="earned, 7 days" value={dollars(stats.earned)} strong /></div>
            </div>
            <div className="mt-2 flex flex-wrap items-start">
              <details className="order-last w-full sm:order-none sm:w-auto sm:grow sm:basis-80 open:basis-full!">
                <summary className="inline-flex min-h-11 items-center gap-1.5 font-semibold"><ChevronDown size={18} aria-hidden className="transition-transform [[open]>summary>&]:rotate-180" />Breakdown</summary>
                <Breakdown game={g} stats={stats} me={me} games={games} />
              </details>
              <span className="ml-auto flex flex-wrap">{canEdit && g.owner === me && <a href={`#/edit/${g.id}`} className={action}>Edit</a>}
              <CopyButton text={`${location.origin}/#/play/${g.id}`} className={action}>Copy link</CopyButton>
              {g.owner === me && <button type="button" disabled={toggling !== null} onClick={() => toggle(g)} className={action}>{toggling === g.id ? 'Saving' : g.open ? 'Unpublish' : 'Publish again'}</button>}</span>
            </div>
          </li>
        ))}
      </ul>
      {mine.length > 0 && !rows.length && <p className="mt-6 text-quiet">No payouts in the last 7 days. A game is paid when its player presses Finish, or after 30 days if they never do.</p>}

      {visits.length > 0 && (
        <section aria-labelledby="visits" className="mt-14">
          <h2 id="visits" className="text-3xl">Latest visits</h2>
          <p className="mt-2 text-quiet">Playtime is saved about every two minutes and paid when the player presses Finish.</p>
          <ul className="mt-5 divide-y-2 divide-line rounded-3xl border-2 border-ink bg-white px-5">
            {visits.slice(0, 6).map((v, i) => <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3"><span aria-hidden className="size-4 rounded-full border-2 border-ink" style={{ background: tone(v.game) }} /><b>{title(v.game)}</b><span className="text-sm text-quiet">by {isYou(v.player) ? 'you' : short(v.player)}, {ago(v.at)}</span><span className="ml-auto font-heading font-bold tabular-nums">{duration(v.seconds)}</span></li>)}
          </ul>
        </section>
      )}

      {rows.length > 0 && (
        <section aria-labelledby="mine-paid" className="mt-14">
          <div className="flex flex-wrap items-center gap-3"><h2 id="mine-paid" className="mr-auto text-3xl">Payouts{only ? ` of ${title(only)}` : ''}</h2>
            <button type="button" onClick={() => saveCsv('vibedock-payouts.csv', payoutsCsv(shown, chosen, me))} className={action}><Download size={18} aria-hidden />Download CSV</button></div>
          {shown.length ? <PayoutList rows={shown.slice(0, room)} mine={chosen} /> : <p className="mt-6 text-quiet">Nothing for this game in the last 7 days.</p>}
          {shown.length > room && <div className="mt-6 text-center"><Button look="plain" onClick={() => setRoom(room + ROWS)}>Show more, {shown.length - room} left</Button></div>}
        </section>
      )}
    </>
  );
}

/** A connected account with nothing published yet: what is done, and what comes next. */
function FirstGame({ wallet }: { wallet: boolean }) {
  const { chooseWallet } = usePlayer();
  const steps: [boolean, string, string, ReactNode][] = [
    [wallet, wallet ? 'Wallet connected' : 'Connect a wallet', wallet ? 'Your games and earnings will belong to it.' : 'Optional on the test network. It keeps your games and earnings if this browser is cleared.', !wallet && <Button look="plain" onClick={() => chooseWallet(true)}>Connect wallet</Button>],
    [false, 'Publish your first game', 'It needs a title and a link. The games on the home page belong to the people who published them.', <LinkButton href="#/publish">Publish a game</LinkButton>],
    [false, 'Get your first player', 'Share the game’s link. Visits show up here within seconds, and money when a player presses Finish.', null],
  ];
  return (
    <div className="mt-7 grid gap-7 lg:grid-cols-[1.4fr_1fr]">
      <Card pop="var(--color-mint)" className="p-7">
        <h2 className="text-3xl">Three steps to your first payout</h2>
        <ol className="mt-6 grid gap-6">
          {steps.map(([done, name, about, go], i) => (
            <li key={name} className="flex gap-4">
              <span className={`grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink font-heading font-extrabold ${done ? 'bg-mint' : 'bg-paper'}`}>{done ? <Check size={20} strokeWidth={3} aria-label="Done" /> : i + 1}</span>
              <div><b className="font-heading text-lg">{name}</b><p className="text-quiet">{about}</p>{go && <div className="mt-3">{go}</div>}</div>
            </li>
          ))}
        </ol>
      </Card>
      <div className="grid content-center gap-5 rounded-3xl border-2 border-ink bg-ink p-7 text-white">
        <h2 className="text-2xl">Or ask your coding agent</h2>
        <p className="text-slate-300">It adds the kit and fills in the listing. You check it and publish.</p>
        <AgentPrompt />
      </div>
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
