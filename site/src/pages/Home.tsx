import { useEffect, useState } from 'react';
import { PASS_DOLLARS, PASS_XLM, readPayouts, type Game, type Payout } from '../chain';
import { tone } from '../format';
import { AgentPrompt } from '../parts/AgentPrompt';
import { HeroArt } from '../parts/HeroArt';
import { Lineage } from '../parts/Lineage';
import { PayoutList } from '../parts/PayoutList';
import { GameShelf } from '../parts/GameShelf';
import { SplitBar } from '../parts/SplitBar';
import { Stage } from '../parts/Stage';
import { Card, LinkButton, Note } from '../parts/ui';
import { usePlayer } from '../player';
import { splitPass } from '../split';

const STARTER = 'https://late-cat.github.io/vibedock/games/orbit-hop/';

const STEPS = [
  ['Press Play', `Your first game opens a pass that holds $${PASS_DOLLARS}, or ${PASS_XLM} XLM. This is Stellar’s test network, so the XLM is free and there is no wallet to install.`],
  ['Pay by the minute', 'Every game costs 10 cents a minute. The meter starts when your pass opens a game, and you always see it. Pauses and idle tabs are free.'],
  ['Get the rest back', 'Press Finish. The makers are paid for your minutes, and what you did not use returns to you in the same transaction.'],
];

const QUESTIONS = [
  ['Can bots farm it?', 'They can only spend their own money. Playing your own game pays you your own money, less our 5%. It does not count towards the most played list either.'],
  ['Who measures the playtime?', 'This site does, with the player’s browser signing each session. The contract refuses more time than has really passed. It cannot prove that a person was at the keyboard. Playtime is saved about every two minutes, so somebody who knows how could also drop the last stretch and pay less.'],
  ['What if a player never presses Finish?', 'After 30 days anyone can close the pass. Saved playtime is paid, and the rest goes back to whoever paid for it.'],
  ['Can somebody else list my game?', 'Anyone can list a link, but your game can name you as its owner through the kit. Without that line, or with somebody else’s address in it, a listing never charges a player and never earns.'],
  ['What if a copy hides where it came from?', 'Whoever copies a game can also delete the line that names its maker. No website can prevent that. But listing it as a remix is one click, keeps most of the money, and puts both games on each other’s page.'],
  ['What can a listed game do to me?', 'It runs in a closed frame. It cannot reach your wallet or this page, send you to another address, or use your camera or microphone.'],
  ['What does it cost a maker?', 'Listing is free and needs no approval. VibeDock keeps 5% of what players pay.'],
];

export function Home() {
  const { games, gamesError, pass, plays, reloadGames } = usePlayer();
  useEffect(() => { void reloadGames(); }, [reloadGames]);
  const shown = games?.filter(g => g.open && !g.hidden);
  // a first game that opens at once: the others are large downloads
  const first = (shown?.find(g => g.url === STARTER) ?? shown?.[0])?.id ?? 1;
  const remix = shown?.find(g => g.parent);
  return (
    <>
      <section className="relative pb-24 pt-10 lg:pt-14">
        <HeroArt />
        <h1 className="mx-auto max-w-5xl text-center text-[clamp(2.7rem,7.4vw,5.6rem)]">Your AI built the game. <br className="max-sm:hidden" />Now it can <span className="split-mark">get paid.</span></h1>
        <p className="mx-auto mt-6 max-w-2xl text-center text-lg text-quiet text-balance">List it with one link. Players pay 10 cents for each minute in a game, and get the rest of their money back.</p>
        <div className="mb-10 mt-7 flex flex-wrap justify-center gap-4">
          <LinkButton href="#/publish" arrow>Publish your game</LinkButton>
          <LinkButton href={`#/play/${first}`} look="plain">{pass ? 'Keep playing' : 'Play on test money'}</LinkButton>
        </div>
        <div className="relative"><Stage games={shown ?? null} /></div>
        {pass && plays.size > 0 && (
          <Card className="mx-auto mt-10 max-w-2xl p-6"><p className="mb-3 font-heading font-bold">Your pass right now</p><SplitBar games={games} shares={splitPass(pass, plays).shares} /></Card>
        )}
      </section>

      <section aria-labelledby="games">
        <h2 id="games" className="text-4xl">Games</h2>
        {gamesError && <div className="mt-6"><Note>{gamesError}</Note></div>}
        {shown && <GameShelf games={shown} />}
        {!shown && !gamesError && <p className="mt-6 text-quiet">Reading the list from Stellar…</p>}
      </section>

      {shown && (
        <section aria-labelledby="remix" className="mt-24 grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-2">
          <div>
            <h2 id="remix" className="text-4xl">Copies earn nothing. Remixes pay everyone.</h2>
            <p className="mt-5 text-lg text-quiet">Any AI can copy a web game in a minute. Here the game itself names who made it, so a copy listed as new earns nothing. Publish it as a remix and it earns, and the contract sends the original its share of every minute, for good.</p>
            {remix && <LinkButton href={`#/remix/${remix.parent!.game}`} look="plain" className="mt-7">Remix a game</LinkButton>}
          </div>
          <div>{remix ? <Lineage game={remix} games={games!} /> : <Lineage game={{ id: 2, title: 'A remix', parent: { game: 1, bps: 2_000 } }} games={[{ id: 1, title: 'Your game' } as Game]} />}<p className="mt-3 text-sm text-quiet">{remix ? 'Two real games on this site, if one player plays the remix for 50 minutes.' : 'An example: the original asks for 20%, and one player plays the remix for 50 minutes.'}</p></div>
        </section>
      )}

      <section aria-labelledby="how" className="mt-24">
        <h2 id="how" className="text-4xl">How the money moves</h2>
        <ol className="mt-8 grid gap-7 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title}><Card pop={tone(i + 1)} className="h-full p-6">
              <span className="grid size-11 place-items-center rounded-full border-2 border-ink font-heading text-lg font-extrabold" style={{ background: tone(i + 2) }}>{i + 1}</span>
              <h3 className="mt-4 text-2xl">{title}</h3><p className="mt-2 text-quiet">{text}</p>
            </Card></li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="makers" className="mt-24 grid gap-10 rounded-[2rem] border-2 border-ink bg-ink p-7 text-white md:p-12 lg:grid-cols-2">
        <div>
          <h2 id="makers" className="text-4xl">One prompt away from payday.</h2>
          <p className="mt-5 text-lg text-slate-300">Give your coding agent one line. It adds the kit to your game and fills in the listing. You check it and press Publish; the agent never touches a key.</p>
          <LinkButton href="#/publish" look="plain" className="mt-7">Or fill it in yourself</LinkButton>
        </div>
        <AgentPrompt />
      </section>

      <Payouts />

      <section aria-labelledby="questions" className="mt-24">
        <h2 id="questions" className="text-4xl">Fair questions</h2>
        <div className="mt-8 grid items-start gap-5 md:grid-cols-2">
          {QUESTIONS.map(([q, a]) => (
            <details key={q} className="rounded-3xl border-2 border-ink bg-white p-5 open:pb-6"><summary className="font-heading text-lg font-bold">{q}</summary><p className="mt-3 text-quiet">{a}</p></details>
          ))}
        </div>
      </section>
    </>
  );
}

function Payouts() {
  const { games } = usePlayer();
  const [rows, setRows] = useState<Payout[] | null>(null);
  useEffect(() => {
    // the contract's own events, read again every few seconds, so a pass settled anywhere shows up here
    const read = () => { if (!document.hidden) readPayouts().then(setRows, () => {}); };
    read();
    const timer = setInterval(read, 8_000);
    return () => clearInterval(timer);
  }, []);
  // our own test listings are unpublished; their payouts stay in the open numbers
  const shown = rows?.filter(r => [r.game, r.from].every(id => !id || games?.some(g => g.id === id && g.open && !g.hidden)));
  if (!shown?.length) return null;
  return (
    <section aria-labelledby="payouts" className="mt-24">
      <h2 id="payouts" className="text-4xl">Latest payouts</h2>
      <p className="mt-3 text-quiet">Read live from the contract on Stellar testnet.</p>
      <PayoutList rows={shown.slice(0, 6)} />
      <p className="mt-4"><a href="#/numbers" className="inline-block py-2.5 font-semibold text-violet-deep underline decoration-2 underline-offset-2">All the numbers</a></p>
    </section>
  );
}
