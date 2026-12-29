import { ArrowRight, Loader2 } from 'lucide-react';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';

type Look = 'primary' | 'plain';
const looks: Record<Look, string> = { primary: 'bg-violet-deep text-white', plain: 'bg-paper text-ink hover:bg-amber' };
const shape = 'pop pop-press inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink px-6 h-12 font-heading font-bold whitespace-nowrap disabled:opacity-60 disabled:cursor-default';

export const Button = ({ look = 'primary', busy, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look; busy?: boolean }) => (
  <button className={`${shape} ${looks[look]} ${className}`} disabled={busy || rest.disabled} {...rest}>
    {busy && <Loader2 size={18} className="animate-spin" aria-hidden />}{children}
  </button>
);

export const LinkButton = ({ look = 'primary', arrow, children, className = '', ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { look?: Look; arrow?: boolean }) => (
  <a className={`${shape} ${looks[look]} ${className}`} {...rest}>
    {children}{arrow && <ArrowRight size={18} strokeWidth={3} aria-hidden />}
  </a>
);

export const Card = ({ pop, className = '', children }: { pop?: string; className?: string; children: ReactNode }) => (
  <div className={`pop rounded-3xl border-2 border-ink bg-white ${className}`} style={{ '--pop': pop ?? 'var(--color-line)' } as CSSProperties}>{children}</div>
);

export const Note = ({ kind = 'bad', children }: { kind?: 'bad' | 'good'; children: ReactNode }) => (
  <p role={kind === 'bad' ? 'alert' : 'status'} className={`rounded-2xl border-2 border-ink px-4 py-3 text-sm font-semibold text-ink ${kind === 'bad' ? 'bg-[#fecdd3]' : 'bg-[#bbf7d0]'}`}>{children}</p>
);

export const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-block py-2.5 font-semibold text-violet-deep underline decoration-2 underline-offset-2">{children}</a>
);

export const Chip = ({ on, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }) => (
  <button type="button" aria-pressed={on} className="min-h-11 rounded-full border-2 border-ink px-4 text-sm font-semibold hover:bg-amber aria-pressed:bg-ink aria-pressed:text-white" {...rest}>{children}</button>
);
