import { useEffect, useRef } from 'react';
import { txUrl, type Game } from '../chain';
import { asXlm, dollars, duration, fine } from '../format';
import type { Receipt } from '../player';
import { SplitBar } from './SplitBar';
import { Button, LinkButton } from './ui';

export function ReceiptDialog({ receipt, games, onClose }: { receipt: Receipt; games: Game[] | null; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const seconds = receipt.shares.reduce((n, s) => n + s.seconds, 0);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="receipt-title" className="m-auto w-[min(92vw,30rem)] animate-pop-in rounded-3xl border-2 border-ink bg-paper p-7 text-ink shadow-[8px_8px_0_0_var(--color-mint)] backdrop:bg-ink/70">
      <h2 id="receipt-title" className="text-3xl">{seconds ? `You played ${duration(seconds)} and paid ${fine(receipt.used)}.` : 'Nothing played, nothing paid.'}</h2>
      <p className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-ink bg-mint px-4 py-3 font-semibold">Back to you<span className="ml-auto text-right"><b className="block font-heading text-2xl font-extrabold leading-tight tabular-nums">{fine(receipt.refund)}</b><span className="text-sm">{asXlm(receipt.refund)}, already sent</span></span></p>
      {seconds > 0 && (
        <>
          <h3 className="mb-3 mt-6 text-lg">Who got the {fine(receipt.used)}</h3>
          <SplitBar shares={receipt.shares} games={games} />
          <p className="mt-3 flex border-t-2 border-dashed border-line pt-3 text-sm text-quiet">VibeDock, 5%<span className="ml-auto tabular-nums">{dollars(receipt.fee)}</span></p>
        </>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <LinkButton href={txUrl(receipt.tx)} target="_blank" rel="noreferrer">See it on Stellar</LinkButton>
        <Button look="plain" onClick={() => ref.current?.close()}>Done</Button>
      </div>
    </dialog>
  );
}
