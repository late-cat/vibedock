import type { ReactNode } from 'react';

const SIDES = [['#/player', 'Playing'], ['#/creator', 'Publishing']] as const;

/** One dashboard with two sides: what you spend as a player, and what you earn as a publisher. */
export const DashboardTop = ({ side, children }: { side: (typeof SIDES)[number][1]; children?: ReactNode }) => (
  <>
    <div className="flex flex-wrap items-center gap-4"><h1 className="mr-auto text-5xl">Dashboard</h1>{children}</div>
    <nav aria-label="Dashboard" className="mt-6 inline-flex rounded-full border-2 border-ink bg-white p-1">
      {SIDES.map(([href, label]) => (
        <a key={href} href={href} aria-current={side === label ? 'page' : undefined} className="flex min-h-11 items-center rounded-full px-5 font-heading font-bold hover:bg-amber aria-[current]:bg-ink aria-[current]:text-white">{label}</a>
      ))}
    </nav>
  </>
);
