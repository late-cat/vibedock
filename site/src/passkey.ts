// A Stellar account opened with a fingerprint, a face or a screen lock. The account is a smart contract, by OpenZeppelin, that
// obeys only the passkey. A passkey cannot pay network fees, so the key in this browser does.
import { Horizon, Networks, Operation, xdr } from '@stellar/stellar-sdk';
import { LocalStorageAdapter, SmartAccountKit, type SmartAccountConfig, type StorageAdapter } from 'smart-account-kit';
import { WalletError } from './wallets';

/** Both are on testnet already: the account's code, and the contract that checks a passkey's signature. */
const ACCOUNT_CODE = 'c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1';
const VERIFIER = 'CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F';

type Approvable = Parameters<SmartAccountKit['sign']>[0];
/** Sends one operation from an account that pays the fee. */
export type SendAs = (operation: xdr.Operation) => Promise<{ hash: string; ledger: number }>;

/** `more` lets a script stand in for the browser's passkey window. */
export class Passkeys {
  private storage: StorageAdapter;
  private kit: SmartAccountKit;
  constructor(more: Partial<SmartAccountConfig> = {}) {
    this.storage = more.storage ?? new LocalStorageAdapter();
    this.kit = new SmartAccountKit({
      rpcUrl: 'https://soroban-testnet.stellar.org', networkPassphrase: Networks.TESTNET, rpName: 'VibeDock',
      accountWasmHash: ACCOUNT_CODE, webauthnVerifierAddress: VERIFIER, storage: this.storage, ...more,
    });
  }

  /** Open the account made in this browser before. Without one, make a passkey, and let `send` put its account on the ledger. */
  open = (send: SendAs) => asking(async () => {
    const known = (await this.storage.getAll()).find(c => c.creationTransactionHash);
    if (known) return (await this.kit.connectWallet({ credentialId: known.credentialId, contractId: known.contractId, fresh: true }))!.contractId;
    const made = await this.kit.createWallet('VibeDock', 'VibeDock', { authenticatorSelection: { residentKey: 'required' } });
    const { func, auth } = made.relayerPayload!;
    const { hash, ledger } = await send(Operation.invokeHostFunction({
      func: xdr.HostFunction.fromXDR(func, 'base64'), auth: auth.map(a => xdr.SorobanAuthorizationEntry.fromXDR(a, 'base64')),
    }));
    // how the account began, so that later visits can check it without asking anybody
    await this.storage.update(made.credentialId, { deploymentStatus: 'deployed', creationTransactionHash: hash, creationLedger: ledger });
    return made.contractId;
  });

  /**
   * Open an account whose passkey came here from another device, through the person's own password manager. The passkey says
   * who they are, an indexer says which account is theirs, and the ledger says how it began. The kit then checks all of it
   * and asks for the passkey once more, as proof.
   */
  find = () => asking(async () => {
    const { credentialId } = await this.kit.authenticatePasskey();
    const [theirs] = await this.kit.discoverContractsByCredential(credentialId) ?? [];
    const contractId = theirs?.contract_id, creationLedger = Number(theirs?.first_seen_ledger);
    const birth = contractId && await birthOf(credentialId, creationLedger);
    if (!birth) throw new WalletError('missing', 'No VibeDock account belongs to that passkey. If you made it just now, wait a minute and try again.');
    await this.storage.save({ credentialId, contractId, ...birth, createdAt: Date.now(), birthWasmHash: ACCOUNT_CODE, creationLedger });
    return (await this.kit.connectWallet({ credentialId, contractId, fresh: true }))!.contractId;
  });

  /** Ask for the fingerprint, and put its signature on everything in `tx` that needs this account's word. */
  approve = (address: string, tx: Approvable) => asking(async () => {
    if (this.kit.contractId !== address) {
      const [known] = await this.storage.getByContract(address);
      await this.kit.connectWallet({ contractId: address, credentialId: known?.credentialId });
    }
    await this.kit.sign(tx);
  });
}

const KEY_BYTES = 65;

/** The transaction that made a passkey's account. In it stands the passkey's public key, and right after that the passkey's id. */
async function birthOf(credentialId: string, ledger: number) {
  const id = atob(credentialId.replace(/-/g, '+').replace(/_/g, '/'));
  let page = await new Horizon.Server('https://horizon-testnet.stellar.org').transactions().forLedger(ledger).limit(200).call();
  while (page.records.length) {
    for (const t of page.records) {
      const bytes = atob(t.envelope_xdr), at = bytes.indexOf(id);
      if (at >= KEY_BYTES) return { creationTransactionHash: t.hash, publicKey: Uint8Array.from(bytes.slice(at - KEY_BYTES, at), c => c.charCodeAt(0)) };
    }
    page = await page.next();
  }
  return null;
}

let mine: Passkeys | null = null;
export const passkeys = () => (mine ??= new Passkeys());

async function asking<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (e) {
    if (e instanceof WalletError) throw e;
    const all = [e, (e as { cause?: unknown }).cause].map(x => `${(x as Error | undefined)?.name} ${(x as Error | undefined)?.message}`).join(' ');
    if (/NotAllowed|not allowed|Abort|cancel/i.test(all)) throw new WalletError('cancelled', 'The passkey window was closed. Nothing was sent.');
    throw e;
  }
}
