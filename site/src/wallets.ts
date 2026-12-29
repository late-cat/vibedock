// The wallets a player can connect. Each library is loaded only when its wallet is used.
import { Keypair, Networks } from '@stellar/stellar-sdk';

export type WalletId = 'passkey' | 'freighter' | 'xbull' | 'albedo';
export type Wallet = {
  id: Exclude<WalletId, 'passkey'>; name: string; about: string; site: string;
  installed(): Promise<boolean>;
  connect(): Promise<string>;
  sign(xdr: string, address: string): Promise<string>;
  /** Sign a plain message (SEP-53), if this wallet can do it without opening a second window. */
  signMessage?(message: string, address: string): Promise<string | null>;
};

const networkPassphrase = Networks.TESTNET;

export class WalletError extends Error {
  constructor(readonly kind: 'missing' | 'cancelled' | 'network' | 'account' | 'other', message: string) { super(message); }
}

/** Wallets word a refusal in many ways. Everything else keeps its own message. */
export function walletError(e: unknown): WalletError {
  if (e instanceof WalletError) return e;
  const { message, code } = (typeof e === 'object' && e ? e : { message: String(e) }) as { message?: string; code?: number };
  if (code === -4 || /declin|reject|denied|cancel|closed/i.test(message ?? '')) return new WalletError('cancelled', 'You cancelled it in your wallet. Nothing was sent.');
  return new WalletError('other', message || 'The wallet did not answer. Please try again.');
}

/** Freighter was renamed in 2026. Many people still have the old name in their browser. */
const VARIAL = 'Varial (Freighter)';

const freighter: Wallet = {
  id: 'freighter', name: VARIAL, about: 'Browser extension', site: 'https://www.freighter.app/',
  installed: async () => (await (await import('@stellar/freighter-api')).isConnected()).isConnected,
  async connect() {
    const api = await import('@stellar/freighter-api');
    if (!(await api.isConnected()).isConnected) throw new WalletError('missing', `${VARIAL} is not installed in this browser.`);
    const got = await api.requestAccess();
    if (got.error) throw got.error;
    await onTestnet(api);
    return got.address;
  },
  async sign(xdr, address) {
    const api = await import('@stellar/freighter-api');
    await onTestnet(api);
    const now = await api.getAddress();
    if (now.address && now.address !== address) throw new WalletError('account', `${VARIAL} is on another account now. Switch it back, or disconnect and connect again.`);
    const got = await api.signTransaction(xdr, { networkPassphrase, address });
    if (got.error) throw got.error;
    return got.signedTxXdr;
  },
  async signMessage(message, address) {
    const api = await import('@stellar/freighter-api');
    const got = await api.signMessage(message, { networkPassphrase, address });
    if (got.error) throw got.error;
    return typeof got.signedMessage === 'string' ? got.signedMessage : got.signedMessage && btoa(String.fromCharCode(...got.signedMessage));
  },
};

async function onTestnet(api: typeof import('@stellar/freighter-api')) {
  const net = await api.getNetworkDetails();
  if (net.error) throw net.error;
  if (net.networkPassphrase !== networkPassphrase) throw new WalletError('network', `${VARIAL} is set to ${net.network || 'another network'}. Switch it to Test Net and try again.`);
}

const xbull: Wallet = {
  id: 'xbull', name: 'xBull', about: 'Extension, or its web wallet', site: 'https://xbull.app/',
  installed: async () => true,
  connect: () => withXBull(b => b.connect({ canRequestPublicKey: true, canRequestSign: true })),
  sign: (xdr, publicKey) => withXBull(b => b.sign({ xdr, publicKey, network: networkPassphrase })),
  signMessage: async (message, address) => ('xBullSDK' in window ? (await withXBull(b => b.signMessage(message, { networkPassphrase, address }))).signedMessage : null),
};

async function withXBull<T>(use: (bridge: import('@creit.tech/xbull-wallet-connect').xBullWalletConnect) => Promise<T>): Promise<T> {
  const { xBullWalletConnect } = await import('@creit.tech/xbull-wallet-connect');
  const bridge = new xBullWalletConnect();
  try { return await use(bridge); } finally { bridge.closeConnections(); }
}

type Albedo = { publicKey(p: object): Promise<{ pubkey: string }>; tx(p: object): Promise<{ signed_envelope_xdr: string }> };
const loadAlbedo = async (): Promise<Albedo> => {
  const m = await import('@albedo-link/intent') as unknown as { default: Albedo & { default?: Albedo } };
  return m.default.default ?? m.default;
};
const albedo: Wallet = {
  id: 'albedo', name: 'Albedo', about: 'Opens in a window, nothing to install', site: 'https://albedo.link/',
  installed: async () => true,
  connect: async () => (await (await loadAlbedo()).publicKey({})).pubkey,
  sign: async (xdr, pubkey) => (await (await loadAlbedo()).tx({ xdr, pubkey, network: 'testnet' })).signed_envelope_xdr,
};

/** The wallet signs a short text that moves no money, and the signature is checked here, so the address really is theirs. */
export async function signIn(wallet: Wallet, address: string): Promise<void> {
  if (!wallet.signMessage) return;
  const message = `Sign in to VibeDock on Stellar Test Net.\nThis moves no money.\n\nAccount: ${address}\nTime: ${new Date().toISOString()}`;
  const signature = await wallet.signMessage(message, address);
  if (signature !== null && !provesAddress(message, signature, address)) throw new WalletError('account', `${wallet.name} signed with a different account. Pick the account you want in the wallet and try again.`);
}

export function provesAddress(message: string, signature: string, address: string): boolean {
  try { return Keypair.fromPublicKey(address).verifyMessage(message, Uint8Array.from(atob(signature), c => c.charCodeAt(0))); } catch { return false; }
}

export const WALLETS: Wallet[] = [freighter, xbull, albedo];
export const walletById = (id: string | null) => WALLETS.find(w => w.id === id);
/** Not a wallet from somewhere else: this site makes the account. See `passkey.ts`. */
export const PASSKEY = 'Passkey wallet';
/** Browsers keep passkeys for named sites only, and only on secure ones. */
export const canPasskey = () => 'PublicKeyCredential' in window && isSecureContext && !/^[\d.]+$/.test(location.hostname);
