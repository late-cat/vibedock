import { useEffect, useState } from 'react';
import { readPicture } from './chain';
import { pictureName } from './cover';
import { coverUrl } from './format';

const kept = new Map<string, Promise<string | null>>();
/** One read for each picture, however many places show it. A read that fails may be tried again. */
const read = (cover: string) => {
  const found = kept.get(cover) ?? readPicture(cover).then(b => b && URL.createObjectURL(b), () => { kept.delete(cover); return null; });
  kept.set(cover, found);
  return found;
};

/** The address to show for a listing's cover, wherever the picture is kept. `blob:` is one the maker has just dropped in. */
export function useCover(cover: string): string | null {
  const [own, setOwn] = useState<{ cover: string; src: string | null } | null>(null);
  const onLedger = !!pictureName(cover);
  useEffect(() => {
    if (!onLedger) return;
    let live = true;
    void read(cover).then(src => { if (live) setOwn({ cover, src }); });
    return () => { live = false; };
  }, [cover, onLedger]);
  if (onLedger) return own?.cover === cover ? own.src : null;
  return cover.startsWith('blob:') ? cover : coverUrl(cover);
}
