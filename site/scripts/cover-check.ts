// A cover picture on testnet: put it on the ledger, read the same bytes back, and be refused with something that is not one.
import assert from 'node:assert/strict';
import { Account, readPicture } from '../src/chain';

const maker = Account.create();
const picture = new Uint8Array(40_000).map((_, i) => (i * 7 + Date.now()) % 256);
picture.set([0xff, 0xd8, 0xff]);

const cover = await maker.putPicture(picture);
const kept = await readPicture(cover);
assert.deepEqual(new Uint8Array(await kept!.arrayBuffer()), picture);
console.log(`kept and read back  ${cover}`);
assert.equal(await maker.putPicture(picture), cover);
await assert.rejects(maker.putPicture(new Uint8Array(100)));
assert.equal(await readPicture(`stellar:${'00'.repeat(32)}`), null);
console.log('all good');
