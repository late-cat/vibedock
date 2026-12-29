import { useCallback, useEffect, useState } from 'react';
import { readEvents, type ChainEvent } from './chain';

// kept between pages, so changing sides does not start from an empty screen
let latest: ChainEvent[] | null = null;

/** The contract's events of the last week, read again every 20 seconds while the tab is looked at. */
export function useEvents() {
  const [events, setEvents] = useState(latest);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(async () => {
    try { latest = await readEvents(); setEvents(latest); setFailed(false); } catch { setFailed(true); }
  }, []);
  useEffect(() => {
    void reload();
    const timer = setInterval(() => { if (!document.hidden) void reload(); }, 20_000);
    return () => clearInterval(timer);
  }, [reload]);
  return { events, failed, reload };
}
