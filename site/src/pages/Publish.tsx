import { Plus, X } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { txUrl } from '../chain';
import { safeUrl, short } from '../format';
import { AgentPrompt } from '../parts/AgentPrompt';
import { Cover } from '../parts/GameCard';
import { Button, Card, LinkButton, Note, Out } from '../parts/ui';
import { usePlayer } from '../player';

type Mate = { to: string; percent: string };
const ADDRESS = /^[GC][A-Z2-7]{55}$/;
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** An agent can open this page with everything filled in: #/publish?title=…&url=…&about=…&cover=…&team=G…:20,G…:10 */
const readTeam = (q: string | null): Mate[] =>
  (q ?? '').split(',').filter(Boolean).slice(0, 3).map(x => { const [to = '', percent = ''] = x.split(':'); return { to: to.trim(), percent: percent.trim() }; });

export function Publish({ query }: { query: URLSearchParams }) {
  const { useOwner, owner: account, wallet, reloadGames, games } = usePlayer();
  const [form, setForm] = useState({ title: query.get('title') ?? '', url: query.get('url') ?? '', about: query.get('about') ?? '', cover: query.get('cover') ?? '' });
  const [team, setTeam] = useState<Mate[]>(() => readTeam(query.get('team')));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const filled = query.has('title');
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const given = team.reduce((n, m) => n + (Number(m.percent) || 0), 0);

  const check = (): string | null => {
    if (!form.title.trim()) return 'Give your game a title.';
    if (bytes(form.title) > 64) return 'That title is too long.';
    if (!safeUrl(form.url)) return 'The game link must start with https://';
    if (form.cover && !safeUrl(form.cover)) return 'The cover link must start with https://';
    if (bytes(form.url) > 256 || bytes(form.cover) > 256) return 'That link is too long.';
    if (bytes(form.about) > 280) return 'The description is too long.';
    for (const m of team) {
      if (!ADDRESS.test(m.to)) return 'A teammate’s Stellar address is not right. It starts with G.';
      if (!(Number(m.percent) > 0)) return 'Every teammate needs a share above 0%.';
    }
    return given >= 100 ? 'Leave a share for yourself.' : null;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = check();
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      const me = useOwner();
      const mates = team.map(m => ({ to: m.to, bps: Math.round(Number(m.percent) * 100) }));
      const rest = 10_000 - mates.reduce((n, m) => n + m.bps, 0);
      setDone(await me.publish({ title: form.title.trim(), url: form.url.trim(), about: form.about.trim(), cover: form.cover.trim(), splits: [{ to: me.address, bps: rest }, ...mates] }));
      await reloadGames();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  if (done) {
    const mine = games?.filter(g => g.owner === account?.address).at(-1);
    return (
      <div className="mx-auto max-w-xl pt-20 text-center">
        <h1 className="text-5xl">{form.title} is live.</h1>
        <p className="mt-5 text-lg text-quiet">It is on the home page now and earns from every pass that plays it. <Out href={txUrl(done)}>See it on Stellar</Out></p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">{mine && <LinkButton href={`#/play/${mine.id}`} arrow>Play it</LinkButton>}<LinkButton href="#/creator" look="plain">Your earnings</LinkButton></div>
        <p className="mt-8 text-sm text-quiet">{wallet ? 'Your connected wallet owns this game.' : 'Your account lives in this browser. Back it up from the Earnings page.'}</p>
      </div>
    );
  }

  return (
    <div className="pt-14">
      <h1 className="text-5xl">{filled ? 'Check and publish' : 'Publish your game'}</h1>
      <p className="mt-4 max-w-2xl text-lg text-quiet">{filled ? 'Your agent filled this in. Look it over, above all the shares, then publish.' : 'Host your game anywhere on the web and list it here. It is free, and nobody has to approve it.'}</p>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <Field label="Title"><input className="field" value={form.title} onChange={set('title')} maxLength={64} required /></Field>
          <Field label="Game link" hint="The page players open. It must allow being shown inside another site."><input className="field" type="url" value={form.url} onChange={set('url')} placeholder="https://" required /></Field>
          <Field label="What is it?" hint="One or two sentences."><textarea className="field" rows={3} value={form.about} onChange={set('about')} maxLength={280} /></Field>
          <Field label="Cover picture link" hint="A wide screenshot. You can leave it empty."><input className="field" type="url" value={form.cover} onChange={set('cover')} placeholder="https://" /></Field>
          <fieldset className="rounded-3xl border-2 border-ink bg-white p-5">
            <legend className="px-2 font-heading text-lg font-bold">Who gets paid</legend>
            <p className="flex font-semibold">You{account && <span className="ml-2 font-normal text-quiet">{short(account.address)}</span>}<span className="ml-auto tabular-nums">{Math.max(0, 100 - given)}%</span></p>
            {team.map((m, i) => (
              <div key={i} className="mt-3 flex items-center gap-2">
                <input className="field min-w-0 grow" aria-label={`Teammate ${i + 1} Stellar address`} placeholder="Stellar address, G…" value={m.to} onChange={e => setTeam(team.map((x, j) => (j === i ? { ...x, to: e.target.value.trim() } : x)))} />
                <input className="field w-20! shrink-0" type="number" min="0.01" max="99" step="any" aria-label={`Teammate ${i + 1} share in percent`} value={m.percent} onChange={e => setTeam(team.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)))} />%
                <button type="button" aria-label={`Remove teammate ${i + 1}`} onClick={() => setTeam(team.filter((_, j) => j !== i))} className="rounded-full p-2 hover:bg-amber"><X size={18} /></button>
              </div>
            ))}
            {team.length < 3 && <button type="button" onClick={() => setTeam([...team, { to: '', percent: '10' }])} className="mt-4 inline-flex items-center gap-2 font-semibold text-violet-deep"><Plus size={18} />Add a teammate</button>}
          </fieldset>
          {error && <Note>{error}</Note>}
          <Button busy={busy} className="justify-self-start">Publish</Button>
        </form>
        <aside className="grid content-start gap-7">
          <Card pop="var(--color-violet)" className="overflow-hidden">
            <Cover game={{ id: (games?.length ?? 0) + 1, title: form.title || 'Your game', cover: form.cover }} className="aspect-video border-b-2 border-ink" key={form.cover} />
            <div className="p-5"><p className="font-heading text-2xl font-extrabold [overflow-wrap:anywhere]">{form.title || 'Your game'}</p><p className="mt-2 text-quiet [overflow-wrap:anywhere]">{form.about || 'Your description shows here.'}</p></div>
          </Card>
          {!filled && <div className="rounded-3xl bg-ink p-5 text-white"><h2 className="mb-4 text-xl">Or let your agent do it</h2><AgentPrompt /></div>}
        </aside>
      </div>
    </div>
  );
}

const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block"><span className="font-heading text-lg font-bold">{label}</span>{hint && <span className="ml-2 text-sm text-quiet">{hint}</span>}<span className="mt-2 block">{children}</span></label>
);
