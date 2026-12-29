import { accountUrl, type Account } from '../chain';
import { short } from '../format';
import { usePlayer } from '../player';
import { CopyButton } from './CopyButton';
import { Out } from './ui';

const link = 'inline-flex min-h-11 items-center gap-2 font-semibold text-violet-deep underline-offset-2 hover:underline';

/** Whose dashboard this is. A wallet is safe to rely on; a test account lives only in this browser, and says so. */
export function AccountBar({ account, note }: { account: Account; note?: string }) {
  const { wallet, walletName, chooseWallet } = usePlayer();
  const isWallet = account.address === wallet?.address;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-3xl border-2 border-ink bg-white px-5 py-2">
      <p className="flex items-center gap-2 font-semibold"><span aria-hidden className="size-3 rounded-full border-2 border-ink" style={{ background: isWallet ? 'var(--color-mint)' : 'var(--color-amber)' }} />{isWallet ? `${walletName} connected` : 'No wallet connected'}</p>
      {!isWallet && <span className="text-sm text-quiet">Free test account</span>}
      <CopyButton text={account.address} title="Copy the address" className={link}>{short(account.address)}</CopyButton>
      <Out href={accountUrl(account.address)}>On Stellar</Out>
      <p className="grow basis-60 text-sm text-quiet">{note ?? (isWallet ? '' : 'VibeDock made it for this browser, and it is not your wallet. Connect a wallet to keep your games and earnings anywhere.')}</p>
      {isWallet ? <a href="#/wallet" className={link}>Wallet</a> : !wallet && <button type="button" onClick={() => chooseWallet(true)} className={link}>Connect wallet</button>}
    </div>
  );
}
