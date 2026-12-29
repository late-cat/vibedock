import { Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { isAddress, txUrl, type Game } from '../chain';
import { notAGame, safeUrl, short } from '../format';
import { CopyButton } from '../parts/CopyButton';
import { claimOf } from '../kit';
import { readRepo } from '../github';
import { ancestors, canRemix } from '../lineage';
import { Lineage } from '../parts/Lineage';
import { AgentPrompt } from '../parts/AgentPrompt';
import { pictureName } from '../cover';
import { CoverPicker, type Picture } from '../parts/CoverPicker';
import { Cover } from '../parts/GameCard';
import { TestRun } from '../parts/TestRun';
import { Button, Card, LinkButton, Note, Out } from '../parts/ui';
import { usePlayer } from '../player';

type Problem = { at?: string; say: string };
type Mate = { to: string; percent: string };
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** An agent can open this page with everything filled in: #/publish?title=…&url=…&about=…&cover=…&team=G…:20,G…:10 */
const readTeam = (q: string | null): Mate[] =>
  (q ?? '').split(',').filter(Boolean).slice(0, 3).map(x => { const [to = '', percent = ''] = x.split(':'); return { to: to.trim(), percent: percent.trim() }; });

/** A listing as the form shows it: the owner's own share is whatever the team leaves. */
const mates = (g: Game): Mate[] => g.splits.filter(s => s.to !== g.owner).map(s => ({ to: s.to, percent: String(s.bps / 100) }));

/** The royalty a game asks for right now. The contract refuses the listing if that has changed by the time it is signed. */
const terms = (g: Game | undefined) => (g?.royaltyBps ? { game: g.id, bps: g.royaltyBps } : null);

export function Edit({ id }: { id: number }) {
  const { games, gamesError, owner } = usePlayer();
  const game = games?.find(g => g.id === id);
  if (!games && !gamesError) return <p className="pt-20 text-center text-quiet">Loading the listing</p>;
  if (!game || game.owner !== owner?.address) return (
    <div className="mx-auto max-w-xl pt-20 text-center">
      <h1 className="text-4xl">{gamesError ? 'Stellar did not answer' : 'Only its owner can edit this'}</h1>
      <p className="mt-4 text-quiet">{gamesError ?? 'Connect the wallet that published the game, or bring its key to this browser.'}</p>
      <LinkButton href="#/creator" look="plain" className="mt-7">Your games</LinkButton>
    </div>
  );
  return <Publish query={new URLSearchParams()} editing={game} />;
}

export function Publish({ query, editing }: { query: URLSearchParams; editing?: Game }) {
  const { useOwner, useAccount, owner: account, wallet, reloadGames, games } = usePlayer();
  const [form, setForm] = useState(() => {
    const from = (k: 'title' | 'url' | 'about' | 'cover' | 'source') => editing?.[k] ?? query.get(k) ?? '';
    return { title: from('title'), url: from('url'), about: from('about'), cover: from('cover'), source: from('source'), royalty: editing ? String(editing.royaltyBps / 100) : query.get('royalty') ?? '15' };
  });
  const [team, setTeam] = useState<Mate[]>(() => (editing ? mates(editing) : readTeam(query.get('team'))));
  const [parentId, setParentId] = useState(editing?.parent?.game ?? (Number(query.get('remix')) || 0));
  const [picture, setPicture] = useState<Picture | null>(null);
  const [repo, setRepo] = useState('');
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  // the kit names its owner, so a maker needs an address before publishing, not after
  useEffect(() => { useOwner(); }, [useOwner]);
  const [error, setError] = useState<string | null>(null);
  const [where, setWhere] = useState<string | undefined>();
  const [done, setDone] = useState<string | null>(null);
  const filled = query.has('title');
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const given = team.reduce((n, m) => n + (Number(m.percent) || 0), 0);

  const parent = editing ? editing.parent : terms(games?.find(g => g.id === parentId));
  const line = ancestors({ parent }, games ?? []);
  const readFromGitHub = async () => {
    setReading(true); setError(null); setWhere(undefined);
    try { setForm({ ...form, ...await readRepo(repo) }); } catch (e) { setError((e as Error).message); } finally { setReading(false); }
  };
  const link = safeUrl(form.url);
  // the address the game itself named in the test run; a new link or account asks again
  const [named, setNamed] = useState<{ url: string; owner: string | null } | null>(null);
  const onNamed = useCallback((url: string, owner: string | null) => setNamed({ url, owner }), []);
  const proven = (!!editing && link === safeUrl(editing.url)) || (named?.url === link && claimOf(account?.address, { playing: false, owner: named?.owner ?? null }) === 'verified');
  const copyOf = link ? games?.find(g => g.id !== editing?.id && g.open && !g.hidden && safeUrl(g.url) === link) : undefined;

  /** What is wrong first, and the field it is in. */
  const check = (): Problem | null => {
    if (!form.title.trim()) return { at: 'title', say: 'Give your game a title.' };
    if (bytes(form.title) > 64) return { at: 'title', say: 'That title is too long.' };
    if (!safeUrl(form.url)) return { at: 'url', say: 'The game link must start with https://' };
    if (!picture && form.cover && !safeUrl(form.cover) && !pictureName(form.cover)) return { say: 'The cover link must start with https://' };
    if (notAGame(form.url)) return { at: 'url', say: notAGame(form.url)! };
    if (form.source && !safeUrl(form.source)) return { at: 'source', say: 'The code link must start with https://' };
    if (!(Number(form.royalty) >= 0 && Number(form.royalty) <= 50)) return { at: 'royalty', say: 'The royalty can be from 0% to 50%.' };
    if (parentId && !parent) return { say: 'That game is not open to remixes.' };
    if (bytes(form.url) > 256 || bytes(form.cover) > 256 || bytes(form.source) > 256) return { say: 'That link is too long.' };
    if (bytes(form.about) > 280) return { at: 'about', say: 'The description is too long.' };
    for (const m of team) {
      if (!isAddress(m.to)) return { say: 'A teammate’s Stellar address is not right. Copy it again, it starts with G.' };
      if (!(Number(m.percent) > 0)) return { say: 'Every teammate needs a share above 0%.' };
    }
    if (given >= 100) return { say: 'Leave a share for yourself.' };
    return proven ? null : { at: 'check', say: 'Press “Check my game” first. It has to name your wallet, so nobody can earn from a game that is not theirs.' };
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = check();
    setError(problem && problem.say);
    setWhere(problem?.at);
    if (problem) {
      const field = problem.at && document.getElementById(`publish-${problem.at}`);
      if (field) { field.scrollIntoView({ block: 'center', behavior: 'smooth' }); field.focus({ preventScroll: true }); }
      return;
    }
    setBusy(true);
    try {
      const me = useOwner();
      // the key in this browser stores the picture, so a wallet is asked only once, to publish
      const cover = picture ? await useAccount().putPicture(new Uint8Array(await picture.bytes.arrayBuffer())) : form.cover.trim();
      if (picture) { setForm(f => ({ ...f, cover })); setPicture(null); }
      const others = team.map(m => ({ to: m.to, bps: Math.round(Number(m.percent) * 100) }));
      const rest = 10_000 - others.reduce((n, m) => n + m.bps, 0);
      const listing = { title: form.title.trim(), url: form.url.trim(), about: form.about.trim(), cover, source: form.source.trim(), royaltyBps: line.length < 2 ? Math.round(Number(form.royalty) * 100) : 0, splits: [{ to: me.address, bps: rest }, ...others] };
      setDone(await (editing ? me.update(editing.id, listing, editing.open) : me.publish(listing, parent)));
      await reloadGames();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };

  if (done) {
    const mine = editing ?? games?.filter(g => g.owner === account?.address).at(-1);
    return (
      <div className="mx-auto max-w-xl pt-20 text-center">
        <h1 className="text-5xl">{form.title} is {editing ? 'updated' : 'live'}.</h1>
        <p className="mt-5 text-lg text-quiet">{editing ? 'Players get the new version of the listing from now on.' : 'It is on the home page now and earns from every pass that plays it.'} <Out href={txUrl(done)}>See it on Stellar</Out></p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">{mine && <LinkButton href={`#/play/${mine.id}`} arrow>Play it</LinkButton>}<LinkButton href="#/creator" look="plain">Your dashboard</LinkButton></div>
        <p className="mt-8 text-sm text-quiet">{wallet ? 'Your connected wallet owns this game.' : 'Your account lives in this browser. Back it up from your dashboard.'}</p>
      </div>
    );
  }

  const wrong = (at: string) => (where === at ? error : null);
  return (
    <div className="pt-14">
      <h1 className="text-5xl">{editing ? `Edit ${editing.title}` : filled ? 'Check and publish' : 'Publish your game'}</h1>
      <p className="mt-4 max-w-2xl text-lg text-quiet">{editing ? 'Move it to a new link, change the picture or share it differently. New shares also apply to passes that are still open.' : filled ? 'Your agent filled this in. Look it over, above all the shares, then publish.' : 'Host your game anywhere on the web and list it here. It is free, and nobody has to approve it. One line in the game proves it is yours.'}</p>
      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <form onSubmit={submit} className="grid content-start gap-5" noValidate>
          {!filled && !editing && (
            <div className="rounded-3xl border-2 border-ink bg-white p-5">
              <Field label="Start from GitHub" hint="Fills in the title, description and links. Optional."><span className="flex gap-3"><input className="field min-w-0" type="url" value={repo} onChange={e => setRepo(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void readFromGitHub(); } }} placeholder="https://github.com/you/your-game" /><Button type="button" look="plain" busy={reading} disabled={!repo.trim()} onClick={readFromGitHub}>Fill in</Button></span></Field>
            </div>
          )}
          <Field label="Title" problem={wrong('title')}><input id="publish-title" className="field" value={form.title} onChange={set('title')} maxLength={64} required /></Field>
          <Field label="Game link" hint="The page players open. It must allow being shown inside another site." problem={wrong('url')}><input id="publish-url" className="field" type="url" value={form.url} onChange={set('url')} placeholder="https://" required /></Field>
          <Field label="What is it?" hint="One or two sentences." problem={wrong('about')}><textarea id="publish-about" className="field" rows={3} value={form.about} onChange={set('about')} maxLength={280} /></Field>
          <CoverPicker link={form.cover} picture={picture} onPicture={setPicture} onLink={cover => setForm(f => ({ ...f, cover }))} />
          <fieldset className="rounded-3xl border-2 border-ink bg-white p-5">
            <legend className="px-2 font-heading text-lg font-bold">Remixes</legend>
            {editing ? line[0] && <p>A remix of <b>{line[0].title}</b>. {editing.parent!.bps / 100}% goes there, and that cannot change.</p> : (
              <Field label="Is it a remix of a game here?"><select className="field" value={parent ? parentId : 0} onChange={e => setParentId(Number(e.target.value))}><option value={0}>No, it is an original</option>{games?.filter(g => canRemix(g, games)).map(g => <option key={g.id} value={g.id}>{g.title}, {g.royaltyBps / 100}% goes back</option>)}</select></Field>
            )}
            {!editing && line[0] && <p className="mt-3 text-sm text-quiet">{line[0].title} gets {parent!.bps / 100}% of whatever this earns, from every pass. Once published, neither of you can change that.</p>}
            {line.length < 2 && <div className="mt-5 grid gap-5 sm:grid-cols-[9rem_1fr]">
              <Field label="Your royalty" problem={wrong('royalty')}><span className="flex items-center gap-2"><input id="publish-royalty" className="field" type="number" min="0" max="50" step="any" value={form.royalty} onChange={set('royalty')} />%</span></Field>
              <Field label="Code link" hint="Optional." problem={wrong('source')}><input id="publish-source" className="field" type="url" value={form.source} onChange={set('source')} placeholder="https://github.com/…" /></Field>
              <p className="text-sm text-quiet sm:col-span-2">{Number(form.royalty) > 0 ? `Others may publish a remix of this game, and ${form.royalty}% of what it earns comes to you. Put 0 if you do not want remixes.` : 'At 0% nobody can publish a remix of this game here.'}</p>
            </div>}
          </fieldset>
          <fieldset className="rounded-3xl border-2 border-ink bg-white p-5">
            <legend className="px-2 font-heading text-lg font-bold">Who gets paid</legend>
            <p className="flex font-semibold">You{account && <CopyButton text={account.address} className="ml-2 inline-flex items-center gap-1.5 font-normal text-quiet hover:text-ink" title="Copy your address">{short(account.address)}</CopyButton>}<span className="ml-auto tabular-nums">{Math.max(0, 100 - given)}%</span></p>
            {team.map((m, i) => (
              <div key={i} className="mt-3 flex items-center gap-2">
                <input className="field min-w-0 grow" aria-label={`Teammate ${i + 1} Stellar address`} placeholder="Stellar address, G…" value={m.to} onChange={e => setTeam(team.map((x, j) => (j === i ? { ...x, to: e.target.value.trim() } : x)))} />
                <input className="field w-20! shrink-0" type="number" min="0.01" max="99" step="any" aria-label={`Teammate ${i + 1} share in percent`} value={m.percent} onChange={e => setTeam(team.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)))} />%
                <button type="button" aria-label={`Remove teammate ${i + 1}`} onClick={() => setTeam(team.filter((_, j) => j !== i))} className="rounded-full p-2 hover:bg-amber"><X size={18} /></button>
              </div>
            ))}
            {team.length < 3 && <button type="button" onClick={() => setTeam([...team, { to: '', percent: '10' }])} className="mt-4 inline-flex items-center gap-2 font-semibold text-violet-deep"><Plus size={18} />Add a teammate</button>}
          </fieldset>
          {copyOf && <Note>{`This link is already listed as “${copyOf.title}”.${copyOf.owner === account?.address ? ' You can edit that listing from your dashboard.' : ' If the game is yours, put your address in its kit, and only your listing earns.'}`}</Note>}
          {error && !(where && where !== 'check') && <Note>{error}</Note>}
          {!proven && <p className="text-sm text-quiet">One step left: prove the game is yours, in the box named <b>Prove it is yours</b>.</p>}
          <Button busy={busy} className="justify-self-start">{editing ? 'Save changes' : 'Publish'}</Button>
        </form>
        <aside className="grid grid-cols-[minmax(0,1fr)] content-start gap-7">
          <Card pop="var(--color-violet)" className="overflow-hidden">
            <Cover game={{ id: (games?.length ?? 0) + 1, title: form.title || 'Your game', cover: picture?.preview ?? form.cover }} className="aspect-video border-b-2 border-ink" key={picture?.preview ?? form.cover} />
            <div className="p-5"><p className="font-heading text-2xl font-extrabold [overflow-wrap:anywhere]">{form.title || 'Your game'}</p><p className="mt-2 text-quiet [overflow-wrap:anywhere]">{form.about || 'Your description shows here.'}</p></div>
          </Card>
          <div id="publish-check" tabIndex={-1} className="outline-none"><TestRun url={safeUrl(form.url)} owner={account?.address} onNamed={onNamed} /></div>
          {line[0] && <section><h2 className="mb-3 text-xl">Where a whole pass would go</h2><Lineage game={{ id: editing?.id ?? (games?.length ?? 0) + 1, title: form.title || 'Your remix', parent }} games={games ?? []} /></section>}
          {!filled && !editing && <div className="rounded-3xl bg-ink p-5 text-white"><h2 className="mb-4 text-xl">Or let your agent do it</h2><AgentPrompt /></div>}
        </aside>
      </div>
    </div>
  );
}

const Field = ({ label, hint, problem, children }: { label: string; hint?: string; problem?: string | null; children: ReactNode }) => (
  <label className="block"><span className="font-heading text-lg font-bold">{label}</span>{hint && <span className="ml-2 text-sm text-quiet">{hint}</span>}<span className="mt-2 block">{children}</span>{problem && <span role="alert" className="mt-2 block text-sm font-semibold text-red-700">{problem}</span>}</label>
);
