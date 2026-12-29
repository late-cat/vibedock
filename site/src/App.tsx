import { useEffect, useState } from 'react';
import { Creator } from './pages/Creator';
import { Maker } from './pages/Maker';
import { Games } from './pages/Games';
import { Home } from './pages/Home';
import { Play } from './pages/Play';
import { Find } from './pages/Find';
import { Player } from './pages/Player';
import { Edit, Publish } from './pages/Publish';
import { NotFound } from './pages/NotFound';
import { Numbers } from './pages/Numbers';
import { Remix } from './pages/Remix';
import { Wallet as WalletIcon } from 'lucide-react';
import { Wallet } from './pages/Wallet';
import { contractUrl, deployment, readHoldings } from './chain';
import { short } from './format';
import { shareOf } from './stats';
import { usePlayer } from './player';
import { Logo } from './parts/Logo';
import { WalletDialog } from './parts/WalletDialog';
import { Out } from './parts/ui';

/** Pages live after the hash, so the built site works on any static host: #/play/3, #/publish?title=… */
function useRoute() {
  const read = () => location.hash.replace(/^#/, '') || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { setRoute(read()); if (location.hash.startsWith('#/')) scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const [path, query = ''] = route.split('?');
  return { path, query: new URLSearchParams(query) };
}

function Header({ path }: { path: string }) {
  const { games, wallet } = usePlayer();
  // makers land on what they earn, everybody else on what they played
  const makes = !!wallet && !!games?.some(g => g.owner === wallet.address || shareOf(g, wallet.address) > 0);
  return (
  <header className="sticky top-3 z-20 mx-auto mt-3 w-[min(94vw,72rem)]">
    <nav className="pop flex h-16 items-center gap-1 rounded-full border-2 border-ink bg-white pl-4 pr-3 max-[22rem]:gap-0 max-[22rem]:pl-2 max-[22rem]:pr-1.5 md:gap-2" aria-label="Main">
      <a href="#/" className="mr-auto flex items-center gap-2 font-heading text-xl font-extrabold"><Logo /></a>
      {[['#/games', 'Games', '/games'], [makes ? '#/creator' : '#/player', 'Dashboard', path === '/player' ? '/player' : '/creator'], ['#/publish', 'Publish', '/publish']].map(([href, label, at]) => (
        <a key={href} href={href} aria-current={path === at ? 'page' : undefined} className="whitespace-nowrap rounded-full px-1.5 py-2 text-sm max-[22rem]:px-1 font-semibold hover:bg-amber aria-[current]:bg-ink aria-[current]:text-white md:px-4 md:text-base">{label}{at === '/publish' && <span className="max-lg:sr-only"> a game</span>}</a>
      ))}
      <WalletButton here={path === '/wallet'} />
    </nav>
  </header>
  );
}

function WalletButton({ here }: { here: boolean }) {
  const { wallet, chooseWallet } = usePlayer();
  const [balance, setBalance] = useState<string | null>(null);
  useEffect(() => {
    if (!wallet) return;
    let live = true;
    const read = () => readHoldings(wallet.address).then(h => { if (live) setBalance(h?.xlm ?? '0'); }, () => {});
    void read();
    const timer = setInterval(() => { if (!document.hidden) void read(); }, 20_000);
    return () => { live = false; clearInterval(timer); };
  }, [wallet]);
  const look = 'ml-1 flex h-11 items-center gap-2 rounded-full border-2 border-ink bg-violet-deep font-heading text-sm font-bold text-white transition-colors hover:bg-ink md:text-base';
  if (!wallet) return <button type="button" onClick={() => chooseWallet(true)} className={`${look} px-3 lg:px-5`}><WalletIcon size={18} aria-hidden /><span className="max-[34rem]:sr-only">Connect<span className="max-lg:sr-only"> wallet</span></span></button>;
  return (
    <a href="#/wallet" aria-current={here ? 'page' : undefined} className={`${look} px-3 min-[34rem]:px-1 lg:pl-4!`}>
      <WalletIcon size={18} aria-hidden className="min-[34rem]:max-lg:hidden" /><span className="max-lg:sr-only">{short(wallet.address)}</span>
      <span className="grid h-8 min-w-16 max-[34rem]:hidden place-items-center whitespace-nowrap rounded-full bg-white px-3 text-sm tabular-nums text-ink">{balance === null ? '…' : `${Math.floor(Number(balance)).toLocaleString('en-US')} XLM`}</span>
    </a>
  );
}

const Footer = () => (
  <footer className="mt-24 border-t-2 border-ink bg-white">
    <div className="mx-auto flex w-[min(92vw,70rem)] flex-wrap gap-x-8 gap-y-3 py-10 text-sm text-quiet">
      <p className="mr-auto max-w-md">VibeDock runs on Stellar testnet. The XLM and the dollars here are test money with no real value.</p>
      <Out href={contractUrl(deployment.app)}>Contract</Out>
      <a href="#/numbers" className="inline-block py-2.5 font-semibold text-violet-deep underline decoration-2 underline-offset-2">Open numbers</a>
      <Out href="https://github.com/late-cat/vibedock">Source</Out>
      <a href="/agent.md" className="inline-block py-2.5 font-semibold text-violet-deep underline decoration-2 underline-offset-2">Publishing guide</a>
    </div>
  </footer>
);

export function App() {
  const { path, query } = useRoute();
  const { choosingWallet } = usePlayer();
  const play = path.match(/^\/play\/(\d+)$/);
  const edit = path.match(/^\/edit\/(\d+)$/);
  const remix = path.match(/^\/remix\/(\d+)$/);
  const maker = path.match(/^\/maker\/([GC][A-Z2-7]{55})$/);
  if (play) return <><Play key={play[1]} id={Number(play[1])} />{choosingWallet && <WalletDialog />}</>;
  return (
    <>
      <Header path={path} />
      {choosingWallet && <WalletDialog />}
      <main className="mx-auto min-h-[70vh] w-[min(92vw,70rem)]">
        {maker ? <Maker key={maker[1]} address={maker[1]} /> : remix ? <Remix key={remix[1]} id={Number(remix[1])} /> : path === '/games' ? <Games /> : path === '/numbers' ? <Numbers /> : path === '/creator' ? <Creator /> : path === '/player' ? <Player /> : path === '/find' ? <Find link={query.get('link') ?? ''} /> : path === '/wallet' ? <Wallet /> : edit ? <Edit key={edit[1]} id={Number(edit[1])} /> : path === '/publish' ? <Publish key={query.toString()} query={query} /> : path === '/' || !path.startsWith('/') ? <Home /> : <NotFound />}
      </main>
      <Footer />
    </>
  );
}
