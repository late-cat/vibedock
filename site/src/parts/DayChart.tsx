/** Seven bars, one a day. `text` is the value as words, shown over its bar. */
export function DayChart({ label, days }: { label: string; days: { day: string; value: number; text: string }[] }) {
  const top = Math.max(...days.map(d => d.value), 0) || 1;
  const name = (day: string) => new Date(`${day}T12:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  return (
    <ol aria-label={label} className="grid grow grid-cols-7 items-end gap-2 sm:gap-4">
      {days.map(d => (
        <li key={d.day} className="min-w-0 text-center text-sm">
          <span className="block h-5 whitespace-nowrap text-[0.7rem] font-semibold tabular-nums sm:text-xs">{d.value > 0 && d.text}</span>
          <span aria-hidden className="flex h-24 items-end border-b-2 border-ink">{d.value > 0 && <span className="block w-full rounded-t-lg border-2 border-b-0 border-ink bg-violet transition-[height] duration-500" style={{ height: `${Math.max(6, (d.value / top) * 100)}%` }} />}</span>
          <span className="mt-1 block text-quiet">{name(d.day)}</span>
        </li>
      ))}
    </ol>
  );
}
