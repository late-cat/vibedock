import { ImagePlus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { shrink } from '../cover';
import { useCover } from '../useCover';

/** A picture dropped in by the maker. It stays in this page until the game is published. */
export type Picture = { bytes: Blob; preview: string };

/** Drop a picture, choose one, or paste a link to one. */
export function CoverPicker({ link, picture, onLink, onPicture }: { link: string; picture: Picture | null; onLink: (link: string) => void; onPicture: (picture: Picture | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const kept = link.startsWith('stellar:');
  const shown = useCover(picture?.preview ?? link);

  const take = async (file: File | undefined) => {
    setOver(false);
    if (!file) return;
    try {
      const bytes = await shrink(file);
      setProblem(null); onPicture({ bytes, preview: URL.createObjectURL(bytes) });
    } catch (e) { setProblem((e as Error).message); }
  };
  const clear = () => { onPicture(null); if (kept) onLink(''); };

  return (
    <div role="group" aria-labelledby="cover-label">
      <span id="cover-label" className="font-heading text-lg font-bold">Cover picture</span><span className="ml-2 text-sm text-quiet">A wide screenshot looks best. Optional.</span>
      <div className={`relative mt-2 rounded-2xl border-2 border-dashed ${over ? 'border-violet bg-violet/10' : 'border-ink bg-white'}`}
        onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
        onDrop={e => { e.preventDefault(); void take([...e.dataTransfer.files].find(f => f.type.startsWith('image/')) ?? e.dataTransfer.files[0]); }}>
        <button type="button" onClick={() => input.current?.click()} className="flex w-full items-center gap-5 rounded-2xl p-4 text-left hover:bg-violet/5">
          <span className="grid aspect-video w-36 shrink-0 place-items-center overflow-hidden rounded-xl bg-line sm:w-44">{shown ? <img src={shown} alt="Your cover" referrerPolicy="no-referrer" className="size-full object-cover" /> : <ImagePlus size={30} className="text-quiet" aria-hidden />}</span>
          <span><b className="block text-violet-deep">{over ? 'Let go to use it' : shown ? 'Change the picture' : 'Drop a picture here, or choose one'}</b><span className="mt-1 block text-sm text-quiet">JPG, PNG or WebP. We cut it to fit.</span></span>
        </button>
        {(picture || kept) && <button type="button" onClick={clear} aria-label="Remove the picture" className="absolute right-2 top-2 rounded-full p-2 hover:bg-amber"><X size={18} /></button>}
        <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a cover picture" onChange={e => { void take(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {problem && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{problem}</p>}
      {!picture && !kept && <label className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-quiet">Or paste a link to one<input className="field min-w-0 grow sm:w-auto!" type="url" value={link} onChange={e => onLink(e.target.value)} placeholder="https://" /></label>}
    </div>
  );
}
