// Cover pictures. A listing names its cover by a link, or, when the maker dropped in a file, by the picture's hash on Stellar.
const REF = /^stellar:([0-9a-f]{64})$/;

export const pictureRef = (hash: Uint8Array) => `stellar:${[...hash].map(b => b.toString(16).padStart(2, '0')).join('')}`;
export const pictureName = (cover: string): Uint8Array | null => {
  const hex = cover.match(REF)?.[1];
  return hex ? Uint8Array.from(hex.match(/../g)!, b => parseInt(b, 16)) : null;
};

const WIDTH = 640, HEIGHT = 360, FITS = 32 * 1024;

/** The largest part of a picture that has the shape of a cover, taken from its middle. */
export function middle(width: number, height: number) {
  const scale = Math.min(width / WIDTH, height / HEIGHT);
  const w = WIDTH * scale, h = HEIGHT * scale;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

/** Cuts any picture to a cover and makes it small enough to keep on the ledger. */
export async function shrink(file: Blob): Promise<Blob> {
  const picture = await createImageBitmap(file).catch(() => { throw new Error('That file is not a picture this browser can read. Try a JPG or PNG.'); });
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff'; // a JPEG has no see-through parts
  g.fillRect(0, 0, WIDTH, HEIGHT);
  const { x, y, w, h } = middle(picture.width, picture.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(picture, x, y, w, h, 0, 0, WIDTH, HEIGHT);
  picture.close();
  for (let quality = 0.85; ; quality -= 0.08) {
    const jpeg = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', quality));
    if (jpeg && (jpeg.size <= FITS || quality < 0.2)) return jpeg;
    if (!jpeg) throw new Error('That picture could not be made smaller. Try another one.');
  }
}
