import { useEffect, useState } from 'react';
import { contractUrl, deployment, readPayouts, type Payout } from '../chain';
import { dollars, duration } from '../format';
import { Note, Out } from '../parts/ui';
import { PayoutList } from '../parts/PayoutList';
import { totals } from '../stats';

/** The platform's own books, open to everybody. There is no other copy: this is read from the contract while you wait. */
export function Numbers() {
  const [rows, setRows] = useState<Payout[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { readPayouts(true).then(setRows, () => setError(true)); }, []);
  const t = rows && totals(rows);
  const tiles: [string, string | undefined][] = [
    ['paid to makers', t ? dollars(t.paid) : undefined], ['of it royalties to originals', t ? dollars(t.royalties) : undefined],
    ['passes finished', t?.passes.toLocaleString('en-US')], ['players', t?.players.toLocaleString('en-US')], ['played', t ? duration(t.seconds) : undefined],
  ];
  return (
    <div className="pt-14">
      <h1 className="text-5xl">Open numbers</h1>
      <p className="mt-4 max-w-2xl text-lg text-quiet">The last 7 days, read from the contract’s events while you wait. Test dollars, and our own automated checks are in here too.</p>
      {error && <div className="mt-6"><Note>Stellar testnet did not answer. Please reload.</Note></div>}
      <dl className="mt-10 grid gap-x-10 gap-y-8 border-y-2 border-ink py-8 sm:grid-cols-2 lg:grid-cols-5">
        {tiles.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end"><dt className="mt-1 text-quiet">{label}</dt><dd className="font-heading text-4xl font-extrabold tabular-nums">{value ?? '…'}</dd></div>)}
      </dl>
      {!!rows?.length && <section className="mt-12"><h2 className="text-3xl">Every payout has a proof</h2><PayoutList rows={rows.slice(0, 30)} /></section>}
      <p className="mt-6"><Out href={contractUrl(deployment.app)}>See the contract on Stellar</Out></p>
    </div>
  );
}
