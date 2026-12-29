import { type ReactNode } from 'react';
import { tone } from '../format';
import { usePlayer } from '../player';
import { Button, Card } from './ui';

/** What the dashboard shows somebody it does not know yet: what it will hold, and the two ways in. */
export function Welcome({ title, text, steps, other }: { title: string; text: string; steps: [string, string][]; other: ReactNode }) {
  const { chooseWallet } = usePlayer();
  return (
    <Card pop="var(--color-violet)" className="mt-8 grid gap-10 p-7 md:p-10 lg:grid-cols-2">
      <div>
        <h2 className="text-4xl">{title}</h2>
        <p className="mt-4 text-lg text-quiet">{text}</p>
        <div className="mt-7 flex flex-wrap gap-4"><Button onClick={() => chooseWallet(true)}>Connect wallet</Button>{other}</div>
        <p className="mt-5 text-sm text-quiet">This is Stellar’s test network, so the XLM is free. Without a wallet, this browser makes a test account for you.</p>
      </div>
      <ol className="grid content-center gap-5">
        {steps.map(([name, about], i) => (
          <li key={name} className="flex gap-4"><span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink font-heading font-extrabold" style={{ background: tone(i + 2) }}>{i + 1}</span>
            <p><b className="block font-heading text-lg">{name}</b><span className="text-quiet">{about}</span></p></li>
        ))}
      </ol>
    </Card>
  );
}
