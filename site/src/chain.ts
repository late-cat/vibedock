// Everything the site does on Stellar. No server is involved: the browser holds a testnet key and signs for itself.
import { Address, Asset, BASE_FEE, Horizon, Keypair, Networks, Operation, StrKey, TransactionBuilder } from '@stellar/stellar-sdk';
import { walletError, WalletError, type Wallet } from './wallets';
import { AssembledTransaction, basicNodeSigner } from '@stellar/stellar-sdk/contract';
import { Api, Server } from '@stellar/stellar-sdk/rpc';
import { nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import { Client as App, type Game as ChainGame, type Listing as ChainListing, type Parent, type Pass as ChainPass, type Split } from './contracts/app';
import { Client as Covers } from './contracts/covers';
import { Client as Till } from './contracts/till';
import { pictureName, pictureRef } from './cover';
import type { Passkeys } from './passkey';
import type { Terms } from './split';
import deployment from './deployment.json';

export { deployment };
export type { Parent, Split };
export type Listing = Omit<ChainListing, 'royalty_bps'> & { royaltyBps: number };
/** `parent` is the game this one is a remix of, and the part of its earnings that goes there. */
export type Game = Listing & { id: number; owner: string; open: boolean; hidden: boolean; parent: Parent | null };
export type Pass = Terms & { payer: string; openedAt: number; seconds: number; plays: Map<number, number> };
/** Money that reached a game: from a player's pass, or, when `from` is set, as a royalty out of a remix's part of one. */
export type Payout = { game: number; from?: number; player: string; seconds: number; amount: bigint; tx: string; at: string };

const RPC = 'https://soroban-testnet.stellar.org';
const HORIZON = 'https://horizon-testnet.stellar.org';
const FRIENDBOT = 'https://friendbot.stellar.org';
const networkPassphrase = Networks.TESTNET;

const rpc = new Server(RPC);
const horizon = new Horizon.Server(HORIZON);
/** What a pass holds, in XLM at the till's fixed testnet rate, and what a minute of play takes from it. */
export const PASS_XLM = deployment.passXlm;
export const PASS_DOLLARS = 5;
export const PER_MINUTE = BigInt(deployment.perMinute);
/** VibeDock's part of a settled pass, for estimates. The contract holds the real one. */
export const FEE_BPS = 500;
/** After this long anybody may settle a pass. */
export const PASS_DAYS = 30;

/** A real Stellar address, checksum included, so a typing slip cannot send a share to nobody. */
export const isAddress = (s: string) => StrKey.isValidEd25519PublicKey(s) || StrKey.isValidContract(s);

export const txUrl = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const contractUrl = (id: string) => `https://stellar.expert/explorer/testnet/contract/${id}`;
export const accountUrl = (id: string) => StrKey.isValidContract(id) ? contractUrl(id) : `https://stellar.expert/explorer/testnet/account/${id}`;

/** Contract errors in words a player or creator can act on. */
const APP_ERRORS: Record<number, string> = {
  2: 'The title or link is missing or too long.',
  3: 'The shares must add up to 100%.',
  4: 'That game does not exist.',
  5: 'This game is closed to new playtime.',
  6: 'You already have an open pass.',
  7: 'You have no open pass.',
  8: 'There is no playtime to save.',
  9: 'That is more playtime than has really passed since the pass was opened.',
  10: 'A pass can hold 8 games. Finish this one to play more.',
  11: 'There is nothing to withdraw yet.',
  12: 'The royalty can be at most 50%.',
  13: 'The original is not open to remixes.',
  14: 'The original changed its royalty just now. Reload to see the new one.',
  16: 'This pass is used up. Finish it to start a new one.',
  15: 'That game is already a remix of a remix. A line holds three games.',
};

/** The network answers some failures with a plain object. */
const messageOf = (e: unknown) => String((e as { message?: unknown } | null)?.message ?? e);

export function explain(e: unknown): string {
  if (e instanceof WalletError) return e.message;
  const text = messageOf(e);
  const code = text.match(/Error\(Contract, #(\d+)\)/)?.[1];
  if (code && APP_ERRORS[+code]) return APP_ERRORS[+code];
  if (/balance is not sufficient|resulting balance|underfunded|insufficient/i.test(text)) return `There is not enough XLM. A pass takes ${PASS_XLM} XLM, gives back what you do not use, and an account keeps a little for itself.`;
  if (/failed to fetch|network|timeout|retry later|50\d/i.test(text)) return 'Stellar testnet did not answer. Please try again.';
  return text.split('\n')[0].slice(0, 200);
}

const reader = { networkPassphrase, rpcUrl: RPC };
const readApp = new App({ ...reader, contractId: deployment.app });

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** Testnet turns requests away when it is busy. Only for work that has not sent anything yet, so asking again is safe. */
async function patiently<T>(ask: () => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    try { return await ask(); } catch (e) {
      if (tries === 5 || !/retry later|queue full|too many requests|429/i.test(messageOf(e))) throw e;
      await wait(400 * 2 ** tries + Math.random() * 400);
    }
  }
}

/** The network hands over at most this many records at a time. */
const RECORDS = 200;

/** Every listing, read straight from the ledger: one request for each 200 games. */
export async function listGames(): Promise<Game[]> {
  const count = (await patiently(() => readApp.game_count())).result;
  const contract = Address.fromString(deployment.app).toScAddress();
  const keys = Array.from({ length: count }, (_, i) => xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
    contract, key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('Game'), xdr.ScVal.scvU32(i + 1)]), durability: xdr.ContractDataDurability.persistent,
  })));
  const pages = Array.from({ length: Math.ceil(count / RECORDS) }, (_, i) => keys.slice(i * RECORDS, (i + 1) * RECORDS));
  const found = await Promise.all(pages.map(page => patiently(() => rpc.getLedgerEntries(...page))));
  return found.flatMap(f => f.entries).flatMap(({ val }) => {
    if (val.type !== 'contractData') return [];
    const [, id] = scValToNative(val.contractData.key) as [string, number];
    return [fromChain(id, scValToNative(val.contractData.val) as StoredGame)];
  }).sort((a, b) => a.id - b.id);
}

/** A cover picture kept on the ledger. Null when it is not there. */
export async function readPicture(cover: string): Promise<Blob | null> {
  const name = pictureName(cover);
  if (!name) return null;
  const key = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
    contract: Address.fromString(deployment.covers).toScAddress(), key: nativeToScVal(name, { type: 'bytes' }), durability: xdr.ContractDataDurability.persistent,
  }));
  const [entry] = (await patiently(() => rpc.getLedgerEntries(key))).entries;
  return entry?.val.type === 'contractData' ? new Blob([new Uint8Array(scValToNative(entry.val.contractData.val) as Uint8Array)], { type: 'image/jpeg' }) : null;
}

type StoredGame = Omit<ChainGame, 'origin'> & { origin: ['Original'] | ['RemixOf', Parent] };

const fromChain = (id: number, { listing: { royalty_bps, ...listing }, origin, owner, open, hidden }: StoredGame): Game =>
  ({ id, owner, open, hidden, ...listing, royaltyBps: royalty_bps, parent: origin[0] === 'RemixOf' ? origin[1] : null });

const toChain = ({ title, url, about, cover, source, splits, royaltyBps }: Listing): ChainListing =>
  ({ title, url, about, cover, source, splits, royalty_bps: royaltyBps });

export async function readPass(player: string): Promise<Pass | null> {
  const p = (await patiently(() => readApp.pass({ player }))).result as ChainPass | undefined;
  if (!p) return null;
  return {
    payer: p.payer, paid: p.paid, perMinute: p.per_minute, feeBps: p.fee_bps, openedAt: Number(p.opened_at), seconds: Number(p.seconds),
    plays: new Map([...p.plays].map(([game, s]) => [Number(game), Number(s)])),
  };
}

export const readEarned = async (of: string): Promise<bigint> => (await patiently(() => readApp.balance({ of }))).result;

/** The network answers for at most 10,000 ledgers at a time, and keeps about a week. */
const EVENT_SPAN = 9_000;

/** Everything the contract has announced, in the order it happened. */
export type ChainEvent = { at: string; tx: string } & (
  | { kind: 'opened'; player: string; payer: string; paid: bigint }
  | { kind: 'played'; player: string; game: number; seconds: number }
  | { kind: 'paid'; player: string; game: number; seconds: number; amount: bigint }
  | { kind: 'royalty'; to: number; from: number; amount: bigint }
  | { kind: 'settled'; player: string; used: bigint; refund: bigint }
  | { kind: 'withdrawn'; of: string; amount: bigint });

const PAYMENTS = ['game_paid', 'royalty_paid'], REST = ['played', 'pass_opened', 'settled', 'withdrawn'];
const topic = (name: string) => [xdr.ScVal.scvSymbol(name).toXDR('base64'), ...Array(name === 'played' || PAYMENTS.includes(name) ? 2 : 1).fill('*')];

/** Payments made to games, newest first: from the last half day, or from all the network keeps. */
export const readPayouts = async (all = false) => payoutsIn(await readEvents(all, PAYMENTS));

export const payoutsIn = (events: ChainEvent[]): Payout[] => events.flatMap((e): Payout[] =>
  e.kind === 'paid' ? [{ game: e.game, player: e.player, seconds: e.seconds, amount: e.amount, tx: e.tx, at: e.at }]
    : e.kind === 'royalty' ? [{ game: e.to, from: e.from, player: '', seconds: 0, amount: e.amount, tx: e.tx, at: e.at }] : []).reverse();

export async function readEvents(all = true, names = [...PAYMENTS, ...REST]): Promise<ChainEvent[]> {
  const { latestLedger, oldestLedger } = await rpc.getHealth();
  const first = oldestLedger + 10;
  const starts: number[] = [];
  for (let at = latestLedger - EVENT_SPAN; ; at -= EVENT_SPAN) {
    starts.push(Math.max(at, first));
    if (!all || at <= first) break;
  }
  const spans = await Promise.all(starts.map((from, i) => eventsBetween(names, from, i ? starts[i - 1] : undefined)));
  return spans.reverse().flat();
}

async function eventsBetween(names: string[], startLedger: number, endLedger?: number): Promise<ChainEvent[]> {
  // a filter holds five topics at most
  const topics = names.map(topic);
  const filters: Api.EventFilter[] = [topics.slice(0, 5), topics.slice(5)].filter(t => t.length).map(t => ({ type: 'contract', contractIds: [deployment.app], topics: t }));
  const limit = 1_000;
  const events: Api.EventResponse[] = [];
  let page = await patiently(() => rpc.getEvents({ startLedger, endLedger, filters, limit }));
  events.push(...page.events);
  while (page.events.length === limit) {
    const { cursor } = page;
    page = await patiently(() => rpc.getEvents({ cursor, filters, limit }));
    // a page that follows a cursor has no end of its own
    events.push(...page.events.filter(e => !endLedger || e.ledger < endLedger));
    if (endLedger && page.events.some(e => e.ledger >= endLedger)) break;
  }
  return events.map(fromEvent);
}

function fromEvent(e: Api.EventResponse): ChainEvent {
  const [name, first, second] = e.topic.map(t => scValToNative(t));
  const data = scValToNative(e.value) as { amount: bigint; seconds: bigint; payer: string; paid: bigint; refund: bigint; to_games: bigint; fee: bigint };
  const proof = { tx: e.txHash, at: e.ledgerClosedAt };
  switch (name) {
    case 'pass_opened': return { kind: 'opened', player: first, payer: data.payer, paid: data.paid, ...proof };
    case 'played': return { kind: 'played', player: first, game: Number(second), seconds: Number(data.seconds), ...proof };
    case 'settled': return { kind: 'settled', player: first, used: data.to_games + data.fee, refund: data.refund, ...proof };
    case 'withdrawn': return { kind: 'withdrawn', of: first, amount: data.amount, ...proof };
    case 'royalty_paid': return { kind: 'royalty', to: Number(first), from: Number(second), amount: data.amount, ...proof };
    default: return { kind: 'paid', player: first, game: Number(second), seconds: Number(data.seconds), amount: data.amount, ...proof };
  }
}

export type Holdings = { xlm: string } | null;

/** What an account holds. Null means testnet does not know the account yet. */
export async function readHoldings(address: string): Promise<Holdings> {
  if (StrKey.isValidContract(address)) {
    const { balanceEntry } = await patiently(() => rpc.getSACBalance(address, Asset.native(), networkPassphrase));
    return balanceEntry ? { xlm: (Number(balanceEntry.amount) / 1e7).toFixed(7) } : null;
  }
  try {
    const { balances } = await horizon.loadAccount(address);
    return { xlm: balances.find(b => b.asset_type === 'native')?.balance ?? '0' };
  } catch (e) {
    if ((e as { response?: { status?: number } }).response?.status === 404) return null;
    throw new Error('Stellar testnet did not answer. Please try again.', { cause: e });
  }
}

const PAYMENT_ERRORS: Record<string, string> = {
  op_underfunded: 'There is not enough XLM for that. Some always stays locked in the account.',
  op_low_reserve: 'A new account needs at least 1 XLM to start.',
  op_no_destination: 'That account does not exist yet. Send at least 1 XLM to create it.',
  tx_insufficient_balance: 'There is not enough XLM for the network fee.',
  tx_bad_seq: 'Another transaction went first. Please try again.',
  tx_bad_auth: 'The wallet signed with a different account. Connect it again.',
};

type Signer = { signTransaction(xdr: string): Promise<{ signedTxXdr: string; signerAddress: string }>; signAuthEntry?: ReturnType<typeof basicNodeSigner>['signAuthEntry'] };

/** Somebody using the site: a testnet key kept in this browser, a wallet they connected, or a passkey. */
export class Account {
  /** `signer` signs whole transactions. An account without one is a passkey's: it approves its own part, and `fees` sends and pays. */
  private constructor(readonly address: string, private signer: Signer | null, private key?: Keypair, private fees?: () => Account, private passkeys?: Passkeys) {}

  private get sender(): Account { return this.fees?.() ?? this; }
  private get options() { return { ...reader, publicKey: this.sender.address, ...this.sender.signer! }; }
  private get app() { return new App({ ...this.options, contractId: deployment.app }); }
  private get till() { return new Till({ ...this.options, contractId: deployment.till }); }
  private get covers() { return new Covers({ ...this.options, contractId: deployment.covers }); }

  private static fromKey = (key: Keypair) => new Account(key.publicKey(), basicNodeSigner(key, networkPassphrase) as Signer, key);
  static create = () => Account.fromKey(Keypair.random());
  static fromSecret = (secret: string) => Account.fromKey(Keypair.fromSecret(secret));
  static fromWallet = (wallet: Wallet, address: string) => new Account(address, {
    signTransaction: async xdr => {
      try { return { signedTxXdr: await wallet.sign(xdr, address), signerAddress: address }; } catch (e) { throw walletError(e); }
    },
  });
  static fromPasskey = (address: string, fees: () => Account, passkeys?: Passkeys) => new Account(address, null, undefined, fees, passkeys);
  /** Open the passkey account of this browser, or make one. `elsewhere`: the passkey was made on another device. */
  static async openPasskey(fees: () => Account, elsewhere = false, passkeys?: Passkeys): Promise<Account> {
    const keys = passkeys ?? (await import('./passkey')).passkeys();
    const address = elsewhere ? await keys.find() : await keys.open(async operation => {
      const payer = fees();
      await payer.ready();
      const sent = await confirmed(() => payer.call(operation));
      return { hash: sent.sendTransactionResponse!.hash, ledger: (sent.getTransactionResponse as Api.GetSuccessfulTransactionResponse).ledger };
    });
    return Account.fromPasskey(address, fees, passkeys);
  }

  /** One contract call that has no client of its own. */
  private call = (operation: xdr.Operation, contractId = deployment.app) =>
    AssembledTransaction.buildWithOp(operation, { ...this.options, contractId, method: '', parseResultXdr: v => v });

  /** A passkey signs only its own part of a transaction. The network then has to work out the cost again, signature included. */
  private async approve<T extends AssembledTransaction<any>>(tx: T): Promise<T> {
    if (!this.fees) return tx;
    void tx.simulationData; // throws if the call would fail anyway, before anybody is asked for a fingerprint
    await (this.passkeys ?? (await import('./passkey')).passkeys()).approve(this.address, tx);
    await tx.simulate();
    return tx;
  }
  private send = <T extends AssembledTransaction<any>>(prepare: () => Promise<T>) => send(async () => this.approve(await prepare()));

  /** Only for the key made in this browser. A wallet never shows its key. */
  get secret() { return this.key?.secret() ?? null; }

  get isPasskey() { return !!this.fees; }

  /** Make sure the account that pays the network fees exists. A passkey's own balance is never filled without asking. */
  async ready(): Promise<void> {
    if (this.fees) return this.sender.ready();
    if (!(await this.exists())) await this.fund();
  }

  /** Free test XLM for an account that never held any. Testnet only. */
  async fund(): Promise<void> {
    const r = await fetch(`${FRIENDBOT}?addr=${this.address}`);
    // a 400 also means "already funded", which happens when two tabs start at once
    if (!r.ok && !(await this.exists())) throw new Error('Stellar testnet could not create your account. Please try again.');
  }

  private exists = () => (this.fees ? readHoldings(this.address).then(h => !!h, () => false) : rpc.getAccount(this.address).then(() => true, () => false));

  /**
   * Pay for a pass in XLM and open it, in one transaction. `payer` pays and approves once. `player` is the browser key
   * that will sign the playtime, so a wallet never interrupts a game.
   */
  static async buyPass(payer: Account, player: Account): Promise<string> {
    await Promise.all([payer.ready(), player.ready()]);
    if (payer.fees) await payer.holds(PASS_XLM);
    return send(async () => {
      const tx = await payer.till.buy_pass({ payer: payer.address, player: player.address });
      // whoever sends the transaction has signed for themselves already
      if (payer.sender.address !== player.address) await tx.signAuthEntries({ address: player.address, signAuthEntry: player.signer!.signAuthEntry });
      return payer.approve(tx);
    });
  }

  /** XLM's own contract refuses too large an amount with a bare number, so it is said in words here first. */
  private async holds(amount: number) {
    if (Number((await readHoldings(this.address))?.xlm ?? 0) < amount) throw new Error(`There is not enough XLM in this wallet for ${amount} XLM. Add some on the Wallet page.`);
  }

  /** Plain XLM, from this account to any other. Creates the other account if it is new. */
  async sendXlm(to: string, amount: string): Promise<string> {
    await this.ready();
    // contracts, and a passkey's account is one, move XLM through its token contract
    if (this.fees || StrKey.isValidContract(to)) {
      await this.holds(Number(amount));
      const xlm = Asset.native().contractId(networkPassphrase);
      const args = [Address.fromString(this.address).toScVal(), Address.fromString(to).toScVal(), nativeToScVal(BigInt(Math.round(Number(amount) * 1e7)), { type: 'i128' })];
      return this.send(() => this.call(Operation.invokeContractFunction({ contract: xlm, function: 'transfer', args }), xlm));
    }
    const isNew = !(await readHoldings(to));
    return this.submit(isNew ? Operation.createAccount({ destination: to, startingBalance: amount }) : Operation.payment({ destination: to, amount, asset: Asset.native() }));
  }

  logPlay = (game: number, seconds: number) =>
    this.send(() => this.app.log_play({ player: this.address, game, seconds: BigInt(seconds) }));

  /** Close the pass: the minutes played are paid, and the rest goes back as XLM to whoever bought it. */
  settle = () => this.send(() => this.till.finish({ player: this.address }));

  async publish(listing: Listing, parent: Parent | null = null): Promise<string> {
    await this.ready();
    for (let tries = 1; ; tries++) {
      try { return await this.send(() => this.app.publish({ owner: this.address, listing: toChain(listing), origin: parent ? { tag: 'RemixOf', values: [parent] } : { tag: 'Original', values: undefined } })); } catch (e) {
        // makers publishing in the same second ask for the same number, and all but one are refused. Nothing happened
        // to the others, so they go again, each after its own short wait
        if (!((e as Error).cause instanceof Failed) || tries === 8) throw e;
        await wait(Math.random() * 2_000 * tries);
      }
    }
  }

  /** Keep a cover picture on the ledger, and get the text a listing names it by. This account pays the network for the space. */
  async putPicture(picture: Uint8Array<ArrayBuffer>): Promise<string> {
    const cover = pictureRef(new Uint8Array(await crypto.subtle.digest('SHA-256', picture)));
    // somebody who publishes again after a refusal has it there already
    if (await readPicture(cover)) return cover;
    await this.ready();
    await this.send(() => this.covers.put({ picture: picture as Buffer }));
    return cover;
  }

  /** Change a listing this account owns. The new shares also apply to passes that are not settled yet. */
  update = (id: number, listing: Listing, open: boolean) => this.send(() => this.app.update({ game: id, listing: toChain(listing), open }));

  /** Close a game to new playtime, or open it again. Open passes that already played it still pay it. */
  setOpen = (game: Game, open: boolean) => this.update(game.id, game, open);

  /** Take out everything this account earned, as XLM. */
  async withdraw(): Promise<string> {
    await this.ready();
    return this.send(() => this.till.cash_out({ of: this.address }));
  }

  private async submit(operation: ReturnType<typeof Operation.payment>): Promise<string> {
    const tx = new TransactionBuilder(await horizon.loadAccount(this.address), { fee: BASE_FEE, networkPassphrase })
      .addOperation(operation).setTimeout(180).build();
    const { signedTxXdr } = await this.signer!.signTransaction(tx.toXDR());
    try {
      return (await horizon.submitTransaction(TransactionBuilder.fromXDR(signedTxXdr, networkPassphrase))).hash;
    } catch (e) {
      const codes = (e as { response?: { data?: { extras?: { result_codes?: { transaction?: string; operations?: string[] } } } } }).response?.data?.extras?.result_codes;
      const code = codes?.operations?.find(c => c !== 'op_success') ?? codes?.transaction ?? '';
      throw new Error(PAYMENT_ERRORS[code] ?? (code ? `Stellar refused it (${code}).` : 'Stellar testnet did not answer. Check the balance before you try again.'), { cause: e });
    }
  }
}

/** The network ran the transaction and undid it. Not the same as an answer that never came. */
class Failed extends Error {}

type Sendable = { signAndSend(): Promise<{ getTransactionResponse?: Api.GetTransactionResponse; sendTransactionResponse?: { hash: string } }> };

const send = async (prepare: () => Promise<Sendable>) => (await confirmed(prepare)).sendTransactionResponse!.hash;

async function confirmed(prepare: () => Promise<Sendable>) {
  try {
    const sent = await (await patiently(prepare)).signAndSend();
    if (sent.getTransactionResponse?.status === Api.GetTransactionStatus.FAILED) throw new Failed('Stellar did not accept the transaction. Please try again.');
    if (sent.getTransactionResponse?.status !== Api.GetTransactionStatus.SUCCESS) throw new Error('Stellar did not confirm it in time. Reload to see whether it went through.');
    return sent;
  } catch (e) {
    throw new Error(explain(e), { cause: e });
  }
}
