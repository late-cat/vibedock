/** Named figures. A value that is still being read is null. */
export const Tiles = ({ tiles, className = '' }: { tiles: [label: string, value: string | null][]; className?: string }) => (
  <dl className={`grid gap-5 ${className}`}>
    {tiles.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end"><dt className="text-sm text-quiet">{label}</dt><dd className="font-heading text-2xl font-extrabold tabular-nums sm:text-3xl">{value ?? '…'}</dd></div>)}
  </dl>
);
