import { useCallback, useEffect, useMemo, useState } from 'react';
import { PASS_XLM, readPayouts, txUrl, type Payout } from '../chain';
import { ago, dollars, duration } from '../format';
import { DashboardTop } from '../parts/DashboardTop';
import { ReceiptDialog } from '../parts/ReceiptDialog';
import { SplitBar } from '../parts/SplitBar';
import { Button, Card, LinkButton, Note, Out } from '../parts/ui';
import { usePlayer, type Receipt } from '../player';
import { splitPass } from '../split';
import { playerPasses } from '../stats';

export function Player() {
  const { account, games, pass, plays, busy, error, settle } = usePlayer();
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const load = useCallback(async () => {
    try { setPayouts(await readPayouts(true)); setFailed(false); } catch { setFailed(true); }
  }, []);
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 20_000);
    return () => clearInterval(timer);
  }, [load]);

  const past = useMemo(() => playerPasses(payouts ?? [], account?.address ?? ''), [payouts, account]);
  const { shares } = pass ? splitPass(pass.paid, pass.feeBps, plays) : { shares: [] };
  const played = shares.reduce((n, s) => n + s.seconds, 0);
  const all = past.flatMap(p => p.shares);
  const tiles: [string, string][] = [
    ['passes settled', String(past.length)],
    ['time played', duration(all.reduce((n, s) => n + s.seconds, 0))],
    ['games played', String(new Set(all.map(s => s.game)).size)],
    ['paid to makers', dollars(all.reduce((n, s) => n + s.amount, 0n))],
  ];

  const finish = async () => {
    const r = await settle();
    if (r) { setReceipt(r); await load(); }
  };

  return (
    <div className="pt-14">
      <DashboardTop side="Playing"><LinkButton href="#/">Find a game</LinkButton></DashboardTop>
      <div className="mt-8 grid items-start gap-7 lg:grid-cols-2">
        <Card pop="var(--color-mint)" className="p-7">
          <h2 className="text-3xl">{pass ? 'Your open pass' : 'No open pass'}</h2>
          {pass ? (
            <>
              <p className="mt-2 text-quiet">{dollars(pass.paid)}, opened {ago(new Date(pass.openedAt * 1000).toISOString())}. {played ? 'If you settle now, it is split like this:' : 'Nothing played on it yet.'}</p>
              {played > 0 && <SplitBar shares={shares} games={games} className="mt-5" />}
              <div className="mt-6 flex flex-wrap gap-3">
                <Button busy={busy === 'settling'} disabled={!played || busy !== null} onClick={finish}>Settle and pay</Button>
                <LinkButton look="plain" href="#/">Keep playing</LinkButton>
              </div>
            </>
          ) : <p className="mt-2 text-quiet">Open any game to start one. A pass costs {PASS_XLM} test XLM, and only the games you play are paid from it.</p>}
          {error && <div className="mt-5"><Note>{error}</Note></div>}
        </Card>
        <Card className="p-7">
          <h2 className="text-3xl">Last 7 days</h2>
          <dl className="mt-5 grid grid-cols-2 gap-5">{tiles.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end"><dt className="text-sm text-quiet">{label}</dt><dd className="font-heading text-3xl font-extrabold tabular-nums">{payouts || !account ? value : '…'}</dd></div>)}</dl>
        </Card>
      </div>
      {failed && <div className="mt-6"><Note>Stellar testnet did not answer. Trying again shortly.</Note></div>}

      <h2 className="mt-14 text-3xl">Settled passes</h2>
      {past.length ? (
        <ul className="mt-5 grid gap-5 lg:grid-cols-2">
          {past.map(p => (
            <li key={p.tx} className="rounded-3xl border-2 border-ink bg-white p-6">
              <div className="mb-3 flex items-center gap-4"><span className="mr-auto font-heading text-lg font-bold">Settled {ago(p.at)}</span><Out href={txUrl(p.tx)}>Proof</Out></div>
              <SplitBar shares={p.shares} games={games} />
            </li>
          ))}
        </ul>
      ) : <p className="mt-5 rounded-3xl border-2 border-dashed border-ink/40 p-7 text-quiet">{payouts || !account ? 'Passes you settle in this browser show up here, with what each game got.' : 'Reading your passes from Stellar…'}</p>}
      {receipt && <ReceiptDialog receipt={receipt} games={games} onClose={() => setReceipt(null)} />}
    </div>
  );
}
