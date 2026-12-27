// Turns the pictures of the Earth into numbers, one byte for each point. A second thread does this heavy work, so that the map keeps moving.

/** A gray picture of the Earth. */
export interface Picture {
  width: number;
  height: number;
  /** One byte for each point, row by row from the north. */
  samples: Uint8Array<ArrayBuffer>;
}

/** Reads a picture at once. The second thread gets only the text of this function, so nothing in it may come from outside. */
export async function readPicture(file: Blob): Promise<Picture> {
  // The largest picture is too large for a canvas on a phone, so it goes through a small one in strips.
  const rows = 256;
  const image = await createImageBitmap(file);
  const { width, height } = image;
  const samples = new Uint8Array(width * height);
  const size = { width, height: rows };
  const canvas: OffscreenCanvas | HTMLCanvasElement = globalThis.document
    ? Object.assign(document.createElement('canvas'), size)
    : new OffscreenCanvas(width, rows);
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen || !('getImageData' in pen)) throw new Error('This browser cannot read a picture');
  for (let top = 0; top < height; top += rows) {
    pen.drawImage(image, 0, -top);
    const { data } = pen.getImageData(0, 0, width, Math.min(rows, height - top));
    // The picture is gray, so red says it all.
    let at = top * width;
    for (let red = 0; red < data.length; red += 4) samples[at++] = data[red];
  }
  image.close();
  return { width, height, samples };
}

type Answer = Picture | { error: string };

/** What the second thread does: it reads one picture and hands it over without a copy. */
const THREAD = `onmessage = ({ data }) => (${readPicture})(data).then(
  (picture) => postMessage(picture, [picture.samples.buffer]),
  (error) => postMessage({ error: String(error) }),
)`;

async function readInBackground(file: Blob): Promise<Picture> {
  const address = URL.createObjectURL(new Blob([THREAD], { type: 'text/javascript' }));
  const thread = new Worker(address);
  try {
    const answer = await new Promise<Answer>((done, failed) => {
      thread.onmessage = ({ data }: MessageEvent<Answer>) => done(data);
      thread.onerror = failed;
      thread.postMessage(file);
    });
    if ('error' in answer) throw new Error(answer.error);
    return answer;
  } finally {
    thread.terminate();
    URL.revokeObjectURL(address);
  }
}

/** Reads a picture in the background. Safari before version 16.4 can't do that, so there the page reads it. */
export const pictureOf = (file: Blob): Promise<Picture> => readInBackground(file).catch(() => readPicture(file));
