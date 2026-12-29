import { useEffect, useRef } from 'react';
import { PASS_XLM, txUrl, type Game } from '../chain';
import { dollars } from '../format';
import type { Receipt } from '../player';
import { SplitBar } from './SplitBar';
import { Button, LinkButton } from './ui';

export function ReceiptDialog({ receipt, games, onClose }: { receipt: Receipt; games: Game[] | null; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="receipt-title" className="m-auto w-[min(92vw,30rem)] animate-pop-in rounded-3xl border-2 border-ink bg-paper p-7 text-ink shadow-[8px_8px_0_0_var(--color-mint)] backdrop:bg-ink/70">
      <h2 id="receipt-title" className="text-3xl">Paid. Here is where your {dollars(receipt.paid)} went.</h2>
      <p className="mt-2 text-quiet">You bought the pass for {PASS_XLM} test XLM. Makers can take their part out as XLM right away.</p>
      <SplitBar shares={receipt.shares} games={games} className="mt-6" />
      <p className="mt-3 flex border-t-2 border-dashed border-line pt-3 text-sm text-quiet">Playsplit fee<span className="ml-auto tabular-nums">{dollars(receipt.fee)}</span></p>
      <div className="mt-6 flex flex-wrap gap-3">
        <LinkButton href={txUrl(receipt.tx)} target="_blank" rel="noreferrer">See it on Stellar</LinkButton>
        <Button look="plain" onClick={() => ref.current?.close()}>Done</Button>
      </div>
    </dialog>
  );
}
