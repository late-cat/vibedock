import { useCallback, useEffect, useState } from 'react';
import { readHoldings, type Holdings } from './chain';

/** What an account holds, read again every ten seconds. Undefined until Stellar answers, null for an account that never held XLM. */
export function useHoldings(address: string | undefined) {
  const [holdings, setHoldings] = useState<Holdings | undefined>();
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!address) return;
    try { setHoldings(await readHoldings(address)); setError(null); } catch (e) { setError((e as Error).message); }
  }, [address]);
  useEffect(() => {
    setHoldings(undefined);
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 10_000);
    return () => clearInterval(timer);
  }, [load]);
  return { holdings, error, load };
}
