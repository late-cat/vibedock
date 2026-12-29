import { useEffect, useState, type RefObject } from 'react';

export type KitReport = { playing: boolean; owner: string | null };

/** What a framed game may say. Anything else in the message is ignored. */
export function readKit(data: unknown): KitReport | null {
  if (typeof data !== 'object' || !data) return null;
  const d = data as Record<string, unknown>;
  if (d.source !== 'playsplit-kit') return null;
  return { playing: d.playing === true, owner: typeof d.owner === 'string' && d.owner ? d.owner : null };
}

/**
 * The game itself names its owner, from its own web address, so nobody who merely lists somebody else's link can claim it.
 * `taken` means the game names another account than the one that listed it.
 */
export type Claim = 'verified' | 'unclaimed' | 'taken';
export const claimOf = (listedBy: string | undefined, kit: KitReport | null): Claim =>
  !kit?.owner ? 'unclaimed' : kit.owner === listedBy ? 'verified' : 'taken';

/** The newest report from the kit inside `frame`. Null until it speaks, or when it has been silent for three seconds. */
export function useKit(frame: RefObject<HTMLIFrameElement | null>, url: string | null) {
  const [report, setReport] = useState<KitReport | null>(null);
  const [spoken, setSpoken] = useState(false);
  useEffect(() => {
    setReport(null);
    setSpoken(false);
    if (!url) return;
    const origin = new URL(url).origin;
    let at = 0;
    const hear = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== origin) return;
      const said = readKit(e.data);
      if (!said) return;
      at = performance.now();
      setSpoken(true);
      setReport(old => (old?.playing === said.playing && old.owner === said.owner ? old : said));
    };
    addEventListener('message', hear);
    const timer = setInterval(() => { if (performance.now() - at > 3000) setReport(null); }, 500);
    return () => { removeEventListener('message', hear); clearInterval(timer); };
  }, [frame, url]);
  return { report, spoken };
}
