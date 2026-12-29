// The wallet path on testnet, with a script standing in for the wallet: pay, play, settle, send XLM, and be refused.
import assert from 'node:assert/strict';
import { Keypair, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import { Account, listGames, readHoldings, txUrl } from '../src/chain';
import type { Wallet } from '../src/wallets';

const pause = (s: number) => new Promise(r => setTimeout(r, s * 1000));
const t0 = Date.now();
const say = (what: string, tx?: string) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  ${what}${tx ? '  ' + txUrl(tx) : ''}`);

// a wallet pays, a browser key plays: the wallet must be asked exactly once
const key = Keypair.random();
let asked = 0;
const wallet = Account.fromWallet({
  sign: async (xdr: string) => { asked++; const tx = TransactionBuilder.fromXDR(xdr, Networks.TESTNET); tx.sign(key); return tx.toXDR(); },
} as unknown as Wallet, key.publicKey());
const browser = Account.create();
// its own game, so this can run beside chain-check.ts without touching the makers counted there
await browser.publish({ title: 'Wallet check', url: 'https://example.com/', about: 'Made by the automated check.', cover: '', source: '', royaltyBps: 0, splits: [{ to: browser.address, bps: 10_000 }] });
const mine = (await listGames()).findLast(g => g.owner === browser.address)!;
say('a wallet paid for a pass', await Account.buyPass(wallet, browser));
await pause(9);
say('the browser key logged play', await browser.logPlay(mine.id, 2));
const xlm = async () => Number((await readHoldings(key.publicKey()))!.xlm);
const before = await xlm();
say('and finished', await browser.settle());
const back = await xlm() - before;
assert.ok(Math.abs(back - 19.9866668) < 1e-6, `two seconds cost $0.0033333, so the wallet gets the rest and pays no fee: ${back}`);
say(`${back} of 20 XLM went back to the wallet`);
await browser.setOpen(mine, false);
assert.equal(asked, 1, 'the wallet is asked once per pass');
say('the wallet sent 10 XLM', await wallet.sendXlm(browser.address, '10'));
say('and started a new account', await wallet.sendXlm(Keypair.random().publicKey(), '5'));
await assert.rejects(wallet.sendXlm(browser.address, '999999'), /not enough XLM/);
const refuses = Account.fromWallet({ sign: async () => { throw { code: -4, message: 'The user rejected this request.' }; } } as unknown as Wallet, key.publicKey());
await assert.rejects(refuses.sendXlm(browser.address, '1'), /You cancelled it/);
say('sending too much and cancelling both say so');
console.log('all good');
