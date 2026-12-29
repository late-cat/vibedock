// The passkey path on testnet, with a script standing in for the fingerprint: make the account, pay, play, finish, publish,
// earn, send XLM, and be cancelled. The site's own code does everything else.
import assert from 'node:assert/strict';
import { createHash, createSign, generateKeyPairSync, randomBytes } from 'node:crypto';
import { Keypair } from '@stellar/stellar-sdk';
import { MemoryStorage, type SmartAccountConfig } from 'smart-account-kit';
import { Account, listGames, readEarned, readHoldings, txUrl } from '../src/chain';
import { Passkeys } from '../src/passkey';

const pause = (s: number) => new Promise(r => setTimeout(r, s * 1000));
const t0 = Date.now();
const say = (what: string, tx?: string) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  ${what}${tx ? '  ' + txUrl(tx) : ''}`);

const rpId = 'vibedock.example', origin = `https://${rpId}`;
const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const id = randomBytes(32).toString('base64url');
const said = (type: string, challenge: string) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
let asked = 0, refuse = false;
const withFinger = (count: () => void) => ({
  startRegistration: async ({ optionsJSON }: { optionsJSON: { challenge: string } }) => ({
    id, rawId: id, type: 'public-key', clientExtensionResults: {},
    response: { clientDataJSON: said('webauthn.create', optionsJSON.challenge).toString('base64url'), attestationObject: '', publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64url') },
  }),
  startAuthentication: async ({ optionsJSON }: { optionsJSON: { challenge: string } }) => {
    if (refuse) throw Object.assign(new Error('The operation either timed out or was not allowed.'), { name: 'NotAllowedError' });
    count();
    const client = said('webauthn.get', optionsJSON.challenge);
    const authenticator = Buffer.concat([createHash('sha256').update(rpId).digest(), Buffer.from([0x05, 0, 0, 0, 0])]); // present and verified
    const signature = createSign('sha256').update(authenticator).update(createHash('sha256').update(client).digest()).sign(privateKey);
    return { id, rawId: id, type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: client.toString('base64url'), authenticatorData: authenticator.toString('base64url'), signature: signature.toString('base64url') } };
  },
}) as unknown as SmartAccountConfig['webAuthn'];
const webAuthn = withFinger(() => { asked++; });

const storage = new MemoryStorage();
const open = () => new Passkeys({ storage, rpId, allowedOrigins: [origin], webAuthn });
const browser = Account.create();
const me = await Account.openPasskey(() => browser, false, open());
say(`a passkey made the account ${me.address}`);
assert.match(me.address, /^C/);

await me.publish({ title: 'Passkey check', url: 'https://example.com/', about: 'Made by the automated check.', cover: '', source: '', royaltyBps: 0, splits: [{ to: me.address, bps: 10_000 }] });
const mine = (await listGames()).findLast(g => g.owner === me.address)!;
say('it published a game');
await assert.rejects(Account.buyPass(me, browser), /not enough XLM/);
say('an empty account is told so, and nothing is put in it unasked');
await me.fund();
asked = 0;
say('it paid for a pass', await Account.buyPass(me, browser));
assert.equal(asked, 1, 'one fingerprint opens a pass');
// another device, meanwhile: nothing is remembered there, only the passkey itself came along
const elsewhere = Account.openPasskey(() => browser, true, new Passkeys({ rpId, allowedOrigins: [origin], webAuthn: withFinger(() => {}), storage: new MemoryStorage() })).then(other => {
  assert.equal(other.address, me.address);
  say('another device found the same account');
});
const xlm = async () => Number((await readHoldings(me.address))!.xlm);
const before = await xlm();
await pause(20);
say('the browser key logged play', await browser.logPlay(mine.id, 12));
say('and finished', await browser.settle());
assert.equal(asked, 1, 'and nothing else is asked of the player');
const back = await xlm() - before;
assert.ok(Math.abs(back - 19.92) < 1e-6, `twelve seconds cost 2 cents, so 19.92 XLM come back: ${back}`);
say(`${back.toFixed(2)} of 20 XLM went back to the passkey account, which paid no fee`);
assert.equal(await readEarned(me.address), 190_000n);
say('it took out what its game earned', await me.withdraw());
assert.ok(Math.abs(await xlm() - before - back - 0.076) < 1e-6);

await elsewhere;

// a later visit: the same account, from what this browser remembers
const later = open();
const again = await Account.openPasskey(() => browser, false, later);
assert.equal(again.address, me.address);
const friend = Keypair.random().publicKey();
say('after coming back it sent 5 XLM to a new account', await again.sendXlm(friend, '5'));
assert.equal(Number((await readHoldings(friend))!.xlm), 5);
say('a key account sent XLM to it', await browser.sendXlm(me.address, '1.5'));
await again.setOpen(mine, false);
await assert.rejects(again.sendXlm(friend, '999999'), /not enough XLM/);
refuse = true;
await assert.rejects(again.sendXlm(friend, '1'), /passkey window was closed/);
say('sending too much and closing the window both say so');
console.log('all good');
