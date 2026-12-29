import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Account, explain, listGames, readPass, type Game, type Pass } from './chain';
import { PASSKEY, signIn, walletById, walletError, type WalletId } from './wallets';
import { lengthOf, splitPass, type Share } from './split';

const KEY = 'vibedock.key';
const WALLET = 'vibedock.wallet';
const PENDING = 'vibedock.pending';
/** Written when a pass ends, so that other tabs look again. */
const PASS_CHANGED = 'vibedock.pass-changed';
/** Ledger time runs a few seconds behind the clock; the contract refuses playtime that is ahead of it. */
const LEDGER_LAG = 8;

export type Receipt = { shares: Share[]; fee: bigint; paid: bigint; used: bigint; refund: bigint; tx: string };
type Busy = null | 'opening' | 'saving' | 'settling';

type PlayerState = {
  games: Game[] | null; gamesError: string | null; reloadGames(): Promise<void>;
  /** The key in this browser. It signs playtime, and never pays: that takes a wallet. */
  account: Account | null; importSecret(secret: string): void;
  /** Whoever pays for passes, owns games and earns: a connected wallet or a passkey's account. */
  wallet: Account | null; walletName: string | null;
  connectWallet(id: Exclude<WalletId, 'passkey'>, onAddress?: () => void): Promise<void>;
  /** Open this browser's passkey account, or make one. `elsewhere`: its passkey was made on another device. */
  connectPasskey(elsewhere?: boolean): Promise<void>; disconnectWallet(): void;
  /** The card that lists the wallets. */
  choosingWallet: boolean; chooseWallet(open: boolean): void;
  /** The key kept in this browser, made when it is first needed. */
  useAccount(): Account;
  pass: Pass | null; busy: Busy; error: string | null; clearError(): void;
  plays: Map<number, number>;
  openPass(): Promise<void>; addPlay(game: number, seconds: number): void;
  save(): Promise<void>; settle(): Promise<Receipt | null>;
};

const Ctx = createContext<PlayerState | null>(null);
export const usePlayer = () => useContext(Ctx)!;

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window: the key lives until the tab closes */ } },
  drop: (k: string) => { try { localStorage.removeItem(k); } catch { /* nothing was kept */ } },
};

function savedAccount(): Account | null {
  const secret = store.get(KEY);
  try { return secret ? Account.fromSecret(secret) : null; } catch { return null; }
}
function savedWallet(fees: () => Account): Account | null {
  const [id = null, address] = store.get(WALLET)?.split(' ') ?? [];
  if (id === 'passkey' && address) return Account.fromPasskey(address, fees);
  const wallet = walletById(id);
  return wallet && address ? Account.fromWallet(wallet, address) : null;
}
function savedPending(): Map<number, number> {
  try { return new Map(JSON.parse(store.get(PENDING) ?? '[]')); } catch { return new Map(); }
}
// an error with a cause was already put in words where it happened
const message = (e: unknown) => (e instanceof Error && e.cause ? e.message : explain(e));

export function PlayerProvider({ children }: { children: ReactNode }) {
  const keyRef = useRef<() => Account>(() => { throw new Error('Not ready yet.'); });
  const [games, setGames] = useState<Game[] | null>(null);
  const [gamesError, setGamesError] = useState<string | null>(null);
  const [account, setAccount] = useState(savedAccount);
  // a passkey's account leaves the network fees to the key in this browser, whichever that is by then
  const [wallet, setWallet] = useState(() => savedWallet(() => keyRef.current()));
  const [walletName, setWalletName] = useState(() => {
    const id = store.get(WALLET)?.split(' ')[0] ?? null;
    return id === 'passkey' ? PASSKEY : walletById(id)?.name ?? null;
  });
  const [choosingWallet, chooseWallet] = useState(false);
  const [pass, setPass] = useState<Pass | null>(null);
  const [pending, setPending] = useState(savedPending);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  // the running work reads these, never a stale render
  const now = useRef({ account, wallet, pass, pending });
  const job = useRef<Promise<unknown> | null>(null);

  const putPass = useCallback((p: Pass | null) => { now.current.pass = p; setPass(p); }, []);
  const putPending = useCallback((p: Map<number, number>) => {
    now.current.pending = p; setPending(p); store.set(PENDING, JSON.stringify([...p]));
  }, []);
  const putAccount = useCallback((a: Account) => { now.current.account = a; setAccount(a); store.set(KEY, a.secret!); }, []);
  const putWallet = useCallback((w: Account | null) => { now.current.wallet = w; setWallet(w); }, []);

  const reloadGames = useCallback(async () => {
    try { setGames(await listGames()); setGamesError(null); } catch (e) { setGamesError(message(e)); }
  }, []);
  // the pages that list games ask again each time they open
  useEffect(() => { void reloadGames(); }, [reloadGames]);
  useEffect(() => {
    if (!account) return;
    let live = true;
    readPass(account.address).then(p => { if (live) { putPass(p); if (!p) putPending(new Map()); } }, () => {});
    return () => { live = false; };
  }, [account, putPass, putPending]);

  // a pass that was finished in another tab must not keep a game open in this one
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key !== PASS_CHANGED || !now.current.account) return;
      readPass(now.current.account.address).then(p => { putPass(p); if (!p) putPending(new Map()); }, () => {});
    };
    addEventListener('storage', on);
    return () => removeEventListener('storage', on);
  }, [putPass, putPending]);

  const useAccount = useCallback(() => {
    if (!now.current.account) putAccount(Account.create());
    return now.current.account!;
  }, [putAccount]);

  keyRef.current = useAccount;

  const connectWallet = useCallback(async (id: WalletId, onAddress?: () => void) => {
    const w = walletById(id)!;
    try {
      const address = await w.connect();
      onAddress?.();
      await signIn(w, address);
      store.set(WALLET, `${id} ${address}`);
      putWallet(Account.fromWallet(w, address)); setWalletName(w.name);
    } catch (e) { throw walletError(e); }
  }, [putWallet]);
  const connectPasskey = useCallback(async (elsewhere = false) => {
    try {
      const w = await Account.openPasskey(() => keyRef.current(), elsewhere);
      store.set(WALLET, `passkey ${w.address}`);
      putWallet(w); setWalletName(PASSKEY);
    } catch (e) { throw walletError(e); }
  }, [putWallet]);
  const disconnectWallet = useCallback(() => { store.drop(WALLET); putWallet(null); setWalletName(null); }, [putWallet]);

  /** One Stellar job at a time: they all use the same account's sequence number. */
  const run = useCallback(<T,>(kind: Busy, work: () => Promise<T>): Promise<T | null> => {
    const next = (job.current ?? Promise.resolve()).then(async () => {
      setBusy(kind); setError(null);
      try { return await work(); } catch (e) { setError(message(e)); return null; } finally { setBusy(null); }
    });
    job.current = next;
    return next;
  }, []);

  /** Puts the time played on the ledger. `all` waits the few seconds the ledger is behind, so nothing is left out. */
  const saveNow = useCallback(async (all = false) => {
    const me = now.current.account;
    const p = now.current.pass;
    if (all && p) {
      const owed = p.seconds + [...now.current.pending.values()].reduce((n, s) => n + Math.floor(s), 0);
      const early = Math.min(owed + LEDGER_LAG - (Date.now() / 1000 - p.openedAt), LEDGER_LAG + 2);
      if (early > 0) await new Promise(r => setTimeout(r, early * 1000));
    }
    for (const [game, seconds] of [...now.current.pending]) {
      const p = now.current.pass;
      if (!me || !p) return;
      const room = Math.floor(Date.now() / 1000 - p.openedAt - LEDGER_LAG - p.seconds);
      const part = Math.min(Math.floor(seconds), room, lengthOf(p) - p.seconds);
      if (part < 1) continue;
      await me.logPlay(game, part);
      const left = new Map(now.current.pending);
      const rest = (left.get(game) ?? 0) - part;
      if (rest >= 1) left.set(game, rest); else left.delete(game);
      putPending(left);
      putPass({ ...p, seconds: p.seconds + part, plays: new Map(p.plays).set(game, (p.plays.get(game) ?? 0) + part) });
    }
  }, [putPass, putPending]);

  const openPass = useCallback(async () => {
    const payer = now.current.wallet;
    if (!payer) return chooseWallet(true);
    await run('opening', async () => {
      const me = useAccount();
      let p = now.current.pass ?? await readPass(me.address);
      if (!p) { putPending(new Map()); await Account.buyPass(payer, me); p = await readPass(me.address); }
      putPass(p);
    });
  }, [run, useAccount, putPass, putPending]);

  const addPlay = useCallback((game: number, seconds: number) => {
    if (!now.current.pass) return;
    const p = new Map(now.current.pending);
    // a pass that is used up takes no more
    const left = lengthOf(now.current.pass) - now.current.pass.seconds - [...p.values()].reduce((n, s) => n + s, 0);
    if (left <= 0) return;
    p.set(game, (p.get(game) ?? 0) + Math.min(seconds, left));
    putPending(p);
  }, [putPending]);

  const save = useCallback(async () => {
    if (now.current.pass && [...now.current.pending.values()].some(s => s >= 1)) await run('saving', saveNow);
  }, [run, saveNow]);

  const settle = useCallback(() => run('settling', async () => {
    await saveNow(true);
    const { account: me, pass: p } = now.current;
    if (!me || !p) throw new Error('You have no open pass.');
    const tx = await me.settle();
    putPass(null); putPending(new Map()); store.set(PASS_CHANGED, tx);
    return { ...splitPass(p, p.plays), paid: p.paid, tx };
  }), [run, saveNow, putPass, putPending]);

  const plays = useMemo(() => {
    const all = new Map(pass?.plays ?? []);
    if (pass) for (const [g, s] of pending) all.set(g, Math.floor((all.get(g) ?? 0) + s));
    return all;
  }, [pass, pending]);

  const value: PlayerState = {
    games, gamesError, reloadGames, account, wallet, walletName, connectWallet, connectPasskey, disconnectWallet, choosingWallet, chooseWallet, useAccount, pass, busy, error, plays, openPass, addPlay, save, settle,
    clearError: () => setError(null),
    importSecret: secret => putAccount(Account.fromSecret(secret.trim())),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
