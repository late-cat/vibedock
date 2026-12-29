import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explain } from '../src/chain';
import { clipUrl, coverUrl, dollars, duration, safeUrl } from '../src/format';
import { splitPass } from '../src/split';
import { Keypair } from '@stellar/stellar-sdk';
import { provesAddress, walletError, WalletError } from '../src/wallets';

test('a pass is shared by time and every unit is accounted for', () => {
  const { shares, fee } = splitPass(50_000_000n, 500, new Map([[1, 6], [2, 2]]));
  assert.deepEqual(shares.map(s => s.amount), [35_625_000n, 11_875_000n]);
  assert.equal(fee, 2_500_000n);
  for (const seconds of [[1, 1, 1], [7, 11, 13], [1, 99_999, 3]]) {
    const r = splitPass(50_000_001n, 333, new Map(seconds.map((s, i) => [i + 1, s])));
    assert.equal(r.shares.reduce((n, s) => n + s.amount, r.fee), 50_000_001n);
  }
  assert.deepEqual(splitPass(50_000_000n, 500, new Map([[1, 0]])).shares, []);
});

test('only https links from other sites are opened', () => {
  assert.equal(safeUrl('https://example.com/game'), 'https://example.com/game');
  for (const bad of ['http://example.com', 'javascript:alert(1)', 'data:text/html,x', 'nonsense']) assert.equal(safeUrl(bad), null);
});

test('clips exist only for the launch covers', () => {
  assert.equal(clipUrl('https://playsplit.pages.dev/covers/skywake.jpg'), '/covers/skywake.mp4');
  assert.equal(clipUrl('https://example.com/covers/skywake.jpg'), null);
  assert.equal(coverUrl('https://example.com/a.jpg'), 'https://example.com/a.jpg');
});

test('money and time read naturally', () => {
  assert.equal(dollars(47_500_000n), '$4.75');
  assert.equal(dollars(0n), '$0.00');
  assert.equal(duration(125), '2m 05s');
});

test('wallet and contract failures say what to do', () => {
  assert.equal(walletError({ code: -4, message: 'x' }).kind, 'cancelled');
  assert.equal(walletError(new Error('User declined access')).kind, 'cancelled');
  assert.equal(walletError(new WalletError('network', 'Switch it')).kind, 'network');
  assert.equal(walletError({}).message, 'The wallet did not answer. Please try again.');
  assert.match(explain(new Error('HostError: Error(Contract, #9)')), /more playtime than has really passed/);
  assert.match(explain(new Error('Failed to fetch')), /did not answer/);
});

test('a sign-in counts only when the named account signed that exact message', () => {
  const key = Keypair.random();
  const signature = Buffer.from(key.signMessage('hello')).toString('base64');
  assert.equal(provesAddress('hello', signature, key.publicKey()), true);
  assert.equal(provesAddress('hello!', signature, key.publicKey()), false);
  assert.equal(provesAddress('hello', signature, Keypair.random().publicKey()), false);
  assert.equal(provesAddress('hello', 'not base64 %', key.publicKey()), false);
});
