import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { favourites, passesCsv, passesOf, playByDay } from '../activity';
import { PASS_DAYS, PASS_DOLLARS, PASS_XLM, txUrl, type Game } from '../chain';
import { ago, dollars, duration } from '../format';
import { AccountBar } from '../parts/AccountBar';
import { BrowserKey } from '../parts/BrowserKey';
import { DashboardTop } from '../parts/DashboardTop';
import { DayChart } from '../parts/DayChart';
import { Cover, GameCard } from '../parts/GameCard';
import { ReceiptDialog } from '../parts/ReceiptDialog';
import { SplitBar } from '../parts/SplitBar';
import { Tiles } from '../parts/Tiles';
import { Button, Card, LinkButton, Note, Out } from '../parts/ui';
import { Welcome } from '../parts/Welcome';
import { usePlayer, type Receipt } from '../player';
import { saveCsv } from '../save';
import { splitPass } from '../split';
import { useEvents } from '../useEvents';

const ROWS = 4;

export function Player() {
  const { account, wallet, owner, games } = usePlayer();
  const shelf = games?.filter(g => g.open && !g.hidden) ?? [];
  return (
    <div className="pt-14">
      <DashboardTop side="Playing"><LinkButton href="#/">Find a game</LinkButton></DashboardTop>
      {owner ? (
        <>
          <AccountBar account={owner} note={wallet ? 'Pays for your passes. Every pass it paid for is here, whichever browser you played in.' : 'Your passes are kept with this browser. Connect a wallet to see them anywhere.'} />
          <Passes shelf={shelf} />
          {account && <BrowserKey />}
        </>
      ) : (
        <>
          <Welcome title="One pass, every game" text={`A $${PASS_DOLLARS} pass opens everything. Only the games you really play get a part of it, and here you see where every cent went.`}
            steps={[['Get a pass', `It costs ${PASS_XLM} test XLM and opens with your first game.`], ['Play anything', 'The clock runs while you play, not in menus or idle tabs.'], ['Settle up', 'Your pass is split by time, with a receipt you can check on Stellar.']]}
            other={shelf[0] && <LinkButton look="plain" href={`#/play/${shelf[0].id}`}>Play without a wallet</LinkButton>} />
          <Shelf title="Start with one of these" games={shelf} />
        </>
      )}
    </div>
  );
}

const Shelf = ({ title, games }: { title: string; games: Game[] }) => !games.length ? null : (
  <section className="mt-14"><h2 className="text-3xl">{title}</h2><div className="mt-6 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">{games.slice(0, 3).map(g => <GameCard key={g.id} game={g} />)}</div></section>
);

function Passes({ shelf }: { shelf: Game[] }) {
  const { account, wallet, games, pass, plays, busy, error, settle } = usePlayer();
  const { events, failed, reload } = useEvents();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [room, setRoom] = useState(ROWS);

  const mine = useMemo(() => passesOf(events ?? [], account?.address, wallet?.address), [events, account, wallet]);
  const past = mine.filter(p => p.settledAt);
  const elsewhere = mine.filter(p => !p.settledAt && p.player !== account?.address);
  const top = useMemo(() => favourites(mine), [mine]);
  const days = useMemo(() => { const keys = new Set(mine.map(p => p.player)); return playByDay(events ?? [], e => keys.has(e.player)); }, [events, mine]);
  const { shares } = pass ? splitPass(pass.paid, pass.feeBps, plays) : { shares: [] };
  const played = shares.reduce((n, s) => n + s.seconds, 0);
  const daysLeft = pass ? Math.max(0, Math.ceil(PASS_DAYS - (Date.now() / 1000 - pass.openedAt) / 86_400)) : 0;
  const paidOut = past.flatMap(p => p.shares).reduce((n, s) => n + s.amount, 0n);
  const makers = new Set(past.flatMap(p => p.shares).map(s => games?.find(g => g.id === s.game)?.owner)).size;
  const value = (v: string) => (events ? v : null);
  const last = shares.length ? shares.reduce((a, b) => (b.seconds > a.seconds ? b : a)) : undefined;
  const again = top.map(t => shelf.find(g => g.id === t.game)).find(g => !!g);
  const fresh = shelf.filter(g => !top.some(t => t.game === g.id) && !plays.has(g.id));

  const finish = async () => {
    const r = await settle();
    if (r) { setReceipt(r); await reload(); }
  };

  return (
    <>
      <div className="mt-7 grid items-start gap-7 lg:grid-cols-2">
        <Card pop="var(--color-mint)" className="p-7">
          <h2 className="text-3xl">{pass ? 'Your open pass' : 'No open pass'}</h2>
          {pass ? (
            <>
              <p className="mt-2 text-quiet">{dollars(pass.paid)}, opened {ago(new Date(pass.openedAt * 1000).toISOString())}, {daysLeft} days left. {played ? 'Settled now, it would be split like this:' : 'Nothing played on it yet.'}</p>
              {played > 0 && <SplitBar shares={shares} games={games} className="mt-5" />}
              <div className="mt-6 flex flex-wrap gap-3">
                <Button busy={busy === 'settling'} disabled={!played || busy !== null} onClick={finish}>Settle and pay</Button>
                <LinkButton look="plain" href={last ? `#/play/${last.game}` : '#/'}>Keep playing</LinkButton>
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 text-quiet">Open any game to start one. A pass costs {PASS_XLM} test XLM, and only the games you play are paid from it.</p>
              <LinkButton className="mt-6" href={again ? `#/play/${again.id}` : '#/'}>{again ? `Play ${again.title}` : 'Pick a game'}</LinkButton>
            </>
          )}
          {error && <div className="mt-5"><Note>{error}</Note></div>}
          {elsewhere.length > 0 && <p className="mt-6 border-t-2 border-line pt-4 text-sm text-quiet">Your wallet also has {elsewhere.length === 1 ? 'an open pass' : `${elsewhere.length} open passes`} in another browser, {duration(elsewhere.flatMap(p => p.shares).reduce((n, s) => n + s.seconds, 0))} played. Settle {elsewhere.length === 1 ? 'it' : 'them'} there.</p>}
        </Card>
        <Card className="flex min-w-0 flex-col p-5 sm:p-7">
          <h2 className="mb-5 text-3xl">Your week</h2>
          <DayChart label="Time played by day" days={days.map(d => ({ day: d.day, value: d.seconds, text: duration(d.seconds) }))} />
          <Tiles className="mt-7 grid-cols-2 border-t-2 border-line pt-6 sm:grid-cols-3" tiles={[
            ['played', value(duration(days.reduce((n, d) => n + d.seconds, 0)))], ['games', value(String(top.length))], ['passes settled', value(String(past.length))],
            ['spent on passes', value(`${mine.filter(p => p.paid && !p.refunded).length * PASS_XLM} XLM`)], ['reached makers', value(dollars(paidOut))], ['makers paid', value(String(makers))],
          ]} />
        </Card>
      </div>
      {failed && <div className="mt-6"><Note>Stellar testnet did not answer. Trying again shortly.</Note></div>}

      {top.length > 0 && (
        <section className="mt-14"><h2 className="text-3xl">Your most played</h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-2">
            {top.slice(0, 6).map(t => {
              const game = games?.find(g => g.id === t.game);
              return game && (
                <li key={t.game} className="flex items-center gap-4 rounded-3xl border-2 border-ink bg-white p-4">
                  <Cover game={game} className="aspect-video w-24 shrink-0 rounded-xl border-2 border-ink sm:w-28 [&>span]:text-sm" />
                  <div className="min-w-0 grow"><p className="font-heading text-lg font-bold [overflow-wrap:anywhere]">{game.title}</p><p className="text-sm text-quiet">{duration(t.seconds)}, {dollars(t.amount)} from you</p></div>
                  {game.open ? <LinkButton look="plain" href={`#/play/${game.id}`} className="h-11! px-4!">Play</LinkButton> : <span className="text-sm text-quiet">Unpublished</span>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
      <Shelf title={top.length ? 'Not played yet' : 'Start with one of these'} games={fresh} />

      <div className="mt-14 flex flex-wrap items-center gap-3"><h2 className="mr-auto text-3xl">Receipts</h2>
        {past.length > 0 && <button type="button" onClick={() => saveCsv('vibedock-passes.csv', passesCsv(past, games ?? []))} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 font-semibold text-violet-deep hover:bg-amber"><Download size={18} aria-hidden />Download CSV</button>}</div>
      {past.length ? (
        <ul className="mt-5 grid gap-5 lg:grid-cols-2">
          {past.slice(0, room).map(p => (
            <li key={p.tx} className="rounded-3xl border-2 border-ink bg-white p-6">
              <div className="mb-3 flex items-center gap-4"><span className="mr-auto font-heading text-lg font-bold">{p.refunded ? 'Refunded' : 'Settled'} {ago(p.settledAt!)}</span><Out href={txUrl(p.tx!)}>Proof</Out></div>
              {p.refunded ? <p className="text-quiet">Nothing was played, so the whole pass went back to whoever paid for it.</p> : <SplitBar shares={p.shares} games={games} />}
            </li>
          ))}
        </ul>
      ) : <p className="mt-5 rounded-3xl border-2 border-dashed border-ink/40 p-7 text-quiet">{events ? 'When you settle a pass, its receipt stays here for a week: every game, its minutes and its money.' : 'Reading your passes from Stellar…'}</p>}
      {past.length > room && <div className="mt-6 text-center"><Button look="plain" onClick={() => setRoom(room + ROWS)}>Show more, {past.length - room} left</Button></div>}
      {receipt && <ReceiptDialog receipt={receipt} games={games} onClose={() => setReceipt(null)} />}
    </>
  );
}
