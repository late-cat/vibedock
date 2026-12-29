// Everything the site does on Stellar. No server is involved: the browser holds a testnet key and signs for itself.
import { Asset, BASE_FEE, Horizon, Keypair, Networks, Operation, StrKey, TransactionBuilder } from '@stellar/stellar-sdk';
import { walletError, WalletError, type Wallet } from './wallets';
import { basicNodeSigner } from '@stellar/stellar-sdk/contract';
import { Api, Server } from '@stellar/stellar-sdk/rpc';
import { scValToNative, xdr } from '@stellar/stellar-sdk';
import { Client as App, type Game as ChainGame, type Pass as ChainPass, type Split } from './contracts/app';
import { Client as Starter } from './contracts/starter';
import deployment from './deployment.json';

export { deployment };
export type { Split };
export type Game = ChainGame & { id: number };
export type Listing = { title: string; url: string; about: string; cover: string; splits: Split[] };
export type Pass = { paid: bigint; feeBps: number; openedAt: number; seconds: number; plays: Map<number, number> };
export type Payout = { game: number; player: string; seconds: number; amount: bigint; tx: string; at: string };

const RPC = 'https://soroban-testnet.stellar.org';
const HORIZON = 'https://horizon-testnet.stellar.org';
const FRIENDBOT = 'https://friendbot.stellar.org';
const networkPassphrase = Networks.TESTNET;

const rpc = new Server(RPC);
const horizon = new Horizon.Server(HORIZON);
const [assetCode, assetIssuer] = deployment.asset.split(':');
const testDollar = new Asset(assetCode, assetIssuer);

/** A real Stellar address, checksum included, so a typing slip cannot send a share to nobody. */
export const isAddress = (s: string) => StrKey.isValidEd25519PublicKey(s) || StrKey.isValidContract(s);

export const txUrl = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const contractUrl = (id: string) => `https://stellar.expert/explorer/testnet/contract/${id}`;
export const accountUrl = (id: string) => `https://stellar.expert/explorer/testnet/account/${id}`;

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
  10: 'A pass can hold 12 games. Settle this one to play more.',
  11: 'There is nothing to withdraw yet.',
};
const STARTER_ERRORS: Record<number, string> = { 1: 'You just had a free pass. Try again in a minute.' };

export function explain(e: unknown, errors = APP_ERRORS): string {
  if (e instanceof WalletError) return e.message;
  const text = e instanceof Error ? e.message : String(e);
  const code = text.match(/Error\(Contract, #(\d+)\)/)?.[1];
  if (code && errors[+code]) return errors[+code];
  if (/failed to fetch|network|timeout|50\d/i.test(text)) return 'Stellar testnet did not answer. Please try again.';
  return text.split('\n')[0].slice(0, 200);
}

const reader = { networkPassphrase, rpcUrl: RPC };
const readApp = new App({ ...reader, contractId: deployment.app });

export async function listGames(): Promise<Game[]> {
  const count = (await readApp.game_count()).result;
  const ids = Array.from({ length: count }, (_, i) => i + 1);
  return Promise.all(ids.map(async id => ({ ...(await readApp.game({ id })).result.unwrap(), id })));
}

export async function readPass(player: string): Promise<Pass | null> {
  const p = (await readApp.pass({ player })).result as ChainPass | undefined;
  if (!p) return null;
  return {
    paid: p.paid, feeBps: p.fee_bps, openedAt: Number(p.opened_at), seconds: Number(p.seconds),
    plays: new Map([...p.plays].map(([game, s]) => [Number(game), Number(s)])),
  };
}

export const readEarned = async (of: string): Promise<bigint> => (await readApp.balance({ of })).result;

/** The network answers for at most 10,000 ledgers at a time, and keeps about a week. */
const EVENT_SPAN = 9_000;

/** Payments made to games, newest first, read from the contract's own events: the last half day, or all the network keeps. */
export async function readPayouts(all = false): Promise<Payout[]> {
  const { latestLedger, oldestLedger } = await rpc.getHealth();
  const first = oldestLedger + 10;
  const starts: number[] = [];
  for (let at = latestLedger - EVENT_SPAN; ; at -= EVENT_SPAN) {
    starts.push(Math.max(at, first));
    if (!all || at <= first) break;
  }
  const spans = await Promise.all(starts.map((from, i) => payoutsBetween(from, i ? starts[i - 1] : undefined)));
  return spans.flat();
}

async function payoutsBetween(startLedger: number, endLedger?: number): Promise<Payout[]> {
  const filters: Api.EventFilter[] = [{ type: 'contract', contractIds: [deployment.app], topics: [[xdr.ScVal.scvSymbol('game_paid').toXDR('base64'), '*', '*']] }];
  const limit = 1_000;
  const events: Api.EventResponse[] = [];
  let page = await rpc.getEvents({ startLedger, endLedger, filters, limit });
  events.push(...page.events);
  while (page.events.length === limit) {
    page = await rpc.getEvents({ cursor: page.cursor, filters, limit });
    // a page that follows a cursor has no end of its own
    events.push(...page.events.filter(e => !endLedger || e.ledger < endLedger));
    if (endLedger && page.events.some(e => e.ledger >= endLedger)) break;
  }
  return events.map(e => {
    const value = scValToNative(e.value) as { seconds: bigint; amount: bigint };
    return {
      player: scValToNative(e.topic[1]), game: Number(scValToNative(e.topic[2])),
      seconds: Number(value.seconds), amount: value.amount, tx: e.txHash, at: e.ledgerClosedAt,
    };
  }).reverse();
}

export type Holdings = { xlm: string; dollars: string } | null;

/** What an account holds. Null means testnet does not know the account yet. */
export async function readHoldings(address: string): Promise<Holdings> {
  try {
    const { balances } = await horizon.loadAccount(address);
    const of = (test: (b: (typeof balances)[number]) => boolean) => balances.find(test)?.balance ?? '0';
    return { xlm: of(b => b.asset_type === 'native'), dollars: of(b => 'asset_code' in b && b.asset_code === assetCode && b.asset_issuer === assetIssuer) };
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

/** Somebody using the site: a testnet key kept in this browser, or a wallet they connected. */
export class Account {
  private app: App;
  private starter: Starter;

  private constructor(readonly address: string, private signer: Signer, private key?: Keypair) {
    const options = { ...reader, publicKey: address, ...signer };
    this.app = new App({ ...options, contractId: deployment.app });
    this.starter = new Starter({ ...options, contractId: deployment.starter });
  }

  private static fromKey = (key: Keypair) => new Account(key.publicKey(), basicNodeSigner(key, networkPassphrase) as Signer, key);
  static create = () => Account.fromKey(Keypair.random());
  static fromSecret = (secret: string) => Account.fromKey(Keypair.fromSecret(secret));
  static fromWallet = (wallet: Wallet, address: string) => new Account(address, {
    signTransaction: async xdr => {
      try { return { signedTxXdr: await wallet.sign(xdr, address), signerAddress: address }; } catch (e) { throw walletError(e); }
    },
  });
  /** Only for the key made in this browser. A wallet never shows its key. */
  get secret() { return this.key?.secret() ?? null; }

  /** Make sure the account exists. Testnet gives new accounts free XLM for fees. */
  async ready(): Promise<void> {
    if (await this.exists()) return;
    const r = await fetch(`${FRIENDBOT}?addr=${this.address}`);
    // a 400 also means "already funded", which happens when two tabs start at once
    if (!r.ok && !(await this.exists())) throw new Error('Stellar testnet could not create your account. Please try again.');
  }

  private exists = () => rpc.getAccount(this.address).then(() => true, () => false);

  /**
   * Free test dollars and an open pass, in one transaction. `payer` pays and approves once. `player` is the browser key
   * that will sign the playtime, so a wallet never interrupts a game.
   */
  static async startFreePass(payer: Account, player: Account): Promise<string> {
    await Promise.all([payer.ready(), player.ready()]);
    const call = payer.starter.start({ payer: payer.address, player: player.address });
    if (payer.address === player.address) return send(call, STARTER_ERRORS);
    return send(call.then(async tx => {
      await tx.signAuthEntries({ address: player.address, signAuthEntry: player.signer.signAuthEntry });
      return tx;
    }), STARTER_ERRORS);
  }

  /** Plain XLM, from this account to any other. Creates the other account if it is new. */
  async sendXlm(to: string, amount: string): Promise<string> {
    await this.ready();
    const isNew = !(await readHoldings(to));
    return this.submit(isNew ? Operation.createAccount({ destination: to, startingBalance: amount }) : Operation.payment({ destination: to, amount, asset: Asset.native() }));
  }

  logPlay = (game: number, seconds: number) =>
    send(this.app.log_play({ player: this.address, game, seconds: BigInt(seconds) }));

  settle = () => send(this.app.settle({ player: this.address }));

  async publish(g: Listing): Promise<string> {
    await this.ready();
    for (let tries = 1; ; tries++) {
      try { return await send(this.app.publish({ owner: this.address, ...g })); } catch (e) {
        // makers publishing in the same second ask for the same number, and all but one are refused. Nothing happened
        // to the others, so they go again, each after its own short wait
        if (!((e as Error).cause instanceof Failed) || tries === 4) throw e;
        await new Promise(r => setTimeout(r, Math.random() * 3_000));
      }
    }
  }

  /** Change a listing this account owns. The new shares also apply to passes that are not settled yet. */
  update = (id: number, listing: Listing & { open: boolean }) => send(this.app.update({ game: id, ...listing }));

  /** Close a game to new playtime, or open it again. Open passes that already played it still pay it. */
  setOpen = ({ id, title, url, about, cover, splits }: Game, open: boolean) => this.update(id, { title, url, about, cover, splits, open });

  /** Take out what was earned, first making sure this account can hold the test dollar. */
  async withdraw(): Promise<string> {
    await this.ready();
    await this.trustTestDollar();
    return send(this.app.withdraw({ to: this.address }));
  }

  private async trustTestDollar(): Promise<void> {
    const account = await horizon.loadAccount(this.address);
    if (account.balances.some(b => 'asset_code' in b && b.asset_code === assetCode && b.asset_issuer === assetIssuer)) return;
    await this.submit(Operation.changeTrust({ asset: testDollar }), account);
  }

  private async submit(operation: ReturnType<typeof Operation.payment>, account?: Awaited<ReturnType<typeof horizon.loadAccount>>): Promise<string> {
    const tx = new TransactionBuilder(account ?? await horizon.loadAccount(this.address), { fee: BASE_FEE, networkPassphrase })
      .addOperation(operation).setTimeout(180).build();
    const { signedTxXdr } = await this.signer.signTransaction(tx.toXDR());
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

async function send(call: Promise<Sendable>, errors = APP_ERRORS): Promise<string> {
  try {
    const sent = await (await call).signAndSend();
    if (sent.getTransactionResponse?.status === Api.GetTransactionStatus.FAILED) throw new Failed('Stellar did not accept the transaction. Please try again.');
    if (sent.getTransactionResponse?.status !== Api.GetTransactionStatus.SUCCESS) throw new Error('Stellar did not confirm it in time. Reload to see whether it went through.');
    return sent.sendTransactionResponse!.hash;
  } catch (e) {
    throw new Error(explain(e, errors), { cause: e });
  }
}
