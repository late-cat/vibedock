import { useEffect, useRef } from 'react';
import { clipUrl } from '../format';

export const stillsOnly = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A silent gameplay loop laid over the cover. It plays only while `on` and in view, and the cover stays if it cannot load. */
export function Clip({ cover, on }: { cover: string; on: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const src = clipUrl(cover);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (!on) { v.pause(); return; }
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.15 });
    watch.observe(v);
    return () => watch.disconnect();
  }, [on, src]);
  if (!src) return null;
  return <video ref={ref} src={src} muted loop playsInline preload={on ? 'auto' : 'none'} aria-hidden tabIndex={-1} onPlaying={e => { e.currentTarget.style.opacity = '1'; }} className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-500" />;
}
