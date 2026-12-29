import { useState } from 'react';
import { usePlayer } from '../player';
import { Button, Note } from './ui';

/** The account is a key in this browser, so its owner must be able to keep it and move it. */
export function BrowserKey() {
  const { account, wallet, importSecret } = usePlayer();
  const secret = account?.secret;
  const [shown, setShown] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <details className="mt-14 rounded-3xl border-2 border-ink bg-white p-6">
      <summary className="font-heading text-lg font-bold">Back up or move this browser’s key</summary>
      <p className="mt-3 max-w-2xl text-quiet">{wallet ? 'Your wallet holds your games and earnings. This key only signs your playtime.' : 'Your account is a testnet key kept only in this browser. Save it somewhere if you want to keep your earnings, or connect a wallet.'} Never paste a key that holds real money.</p>
      {secret && <div className="mt-4 flex flex-wrap items-center gap-4"><Button look="plain" onClick={() => setShown(v => !v)}>{shown ? 'Hide key' : 'Show key'}</Button>{shown && <code className="[overflow-wrap:anywhere]">{secret}</code>}</div>}
      <form className="mt-5 flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); try { importSecret(text); setText(''); setError(null); } catch { setError('That is not a Stellar secret key. It starts with S.'); } }}>
        <input className="field max-w-md" type="password" autoComplete="off" aria-label="Secret key to use here" placeholder="Secret key from another browser" value={text} onChange={e => setText(e.target.value)} />
        <Button look="plain" disabled={!text}>Use this key</Button>
      </form>
      {error && <div className="mt-3"><Note>{error}</Note></div>}
    </details>
  );
}
