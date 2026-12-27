// Loads what the map doesn't need at once: first a light Earth, then the sources, the sharp lines and the sharp pictures.
import { setFacts } from '../data/facts.ts';
import { earth, relief, type TextureName } from '../map/earth.ts';
import { unpackLines } from '../map/land.ts';
import { type Picture, pictureOf } from '../map/pictures.ts';
import { earthCanvas } from './canvas.ts';
import { drawCard } from './card.ts';
import { $ } from './dom.ts';
import { wait } from './frames.ts';
import { keepClock } from './playback.ts';
import { addressOf, loadScript } from './script.ts';
import { live } from './state.ts';
import { refresh } from './update.ts';

// ---------- pictures

/** The offline file carries its pictures inside the page. */
const inPage = window.ATLAS ?? {};

async function request(name: string, tries = 3): Promise<Response> {
  try {
    const response = await fetch(inPage[name] ?? addressOf(`${name}.webp`));
    if (!response.ok) throw new Error(`${name}.webp: ${response.status}`);
    return response;
  } catch (error) {
    if (tries < 2) throw error;
    await wait(400);
    return request(name, tries - 1);
  }
}
/** Loads one picture. `progress` learns the size of every piece in bytes. */
async function loadPicture(name: string, progress?: (bytes: number) => void): Promise<Picture> {
  const response = await request(name);
  if (!progress || !response.body) return pictureOf(await response.blob());
  const reader = response.body.getReader();
  const pieces: BlobPart[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pieces.push(value);
    progress(value.length);
  }
  return pictureOf(new Blob(pieces, { type: 'image/webp' }));
}

// ---------- the light Earth

/** The browser can draw the Earth with WebGL 2. The answer comes when the graphics card is ready. */
let canDraw = Promise.resolve(false);

/** Prepares the drawing of the Earth. Without it the map still shows links and cities. */
export function startEarth(): void {
  prepareEarth();
  earthCanvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    earth.ready = false;
  });
  earthCanvas.addEventListener('webglcontextrestored', async () => {
    earth.textures = {};
    prepareEarth();
    await loadEarth();
    live.dirty = true;
    // The pictures were there once, so a failure here only means that the light ones stay.
    sharpen().catch(() => {});
  });
}
function prepareEarth(): void {
  canDraw = earth.init(earthCanvas).catch((error) => {
    console.error(error);
    return false;
  });
}

/** All light pictures together, in bytes. */
const LIGHT_SIZE = 410_000;
async function loadEarth(): Promise<void> {
  let loaded = 0;
  const light = (name: TextureName): Promise<Picture> =>
    loadPicture(`${name}-s`, (bytes) => {
      loaded += bytes;
      const percent = Math.min(99, Math.round((loaded / LIGHT_SIZE) * 100));
      $('load').textContent = `Loading the Earth, ${percent}%`;
    });
  const [sdf, elev, shade, night] = await Promise.all([light('sdf'), light('elev'), light('shade'), light('night')]);
  relief.coasts = sdf.samples;
  relief.heights = elev.samples;
  if (await canDraw) {
    await Promise.all([
      earth.setPicture('sdf', sdf),
      earth.setPicture('elev', elev),
      earth.setPicture('shade', shade),
      earth.setPicture('night', night),
    ]);
    earth.ready = true;
  }
  $('load').hidden = true;
}

// ---------- everything else

/** Loads the sources and writes them into the card. */
async function loadSources(): Promise<void> {
  await loadScript('facts.js', 'FACTS');
  setFacts(window.FACTS);
  const { scrollTop } = $('card');
  drawCard();
  $('card').scrollTop = scrollTop;
}

/** Waits until the camera stands still, because a large picture would make its flight stutter. */
async function cameraRests(): Promise<void> {
  await wait(300);
  while (live.flight) await wait(120);
}

/** The visitor asked the browser to save data. Only some browsers can tell, so TypeScript doesn't know the field. */
function savesData(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}

/** The pictures that a sharp version is worth loading for on this device. */
function sharpPictures(): TextureName[] {
  const gl = earthCanvas.getContext('webgl2');
  if (!gl || savesData()) return [];
  // The two largest pictures are 8,192 pixels wide, and small screens show no difference in the relief.
  const large = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192;
  const pictures: TextureName[] = ['night'];
  if (large) pictures.push('sdf');
  if (large && Math.max(innerWidth, innerHeight) > 1000) pictures.push('shade');
  return pictures;
}

async function sharpen(): Promise<void> {
  await loadScript('geo.js', 'GEO');
  unpackLines();
  live.dirty = true;
  if (!(await canDraw)) return;
  for (const name of sharpPictures()) {
    const picture = await loadPicture(`${name}-l`);
    await cameraRests();
    await earth.setPicture(name, picture);
    live.dirty = true;
  }
}

/** The sources wait for the light Earth, but they come even if a picture of it is missing. */
export async function loadMap(): Promise<void> {
  await showMap();
  loadSources().catch(() => console.warn('The source list did not load'));
}
async function showMap(): Promise<void> {
  try {
    await loadEarth();
    // Now land and sea are known, so the map can also show radio links that would be possible in theory.
    refresh();
    keepClock();
  } catch (error) {
    $('load').textContent = 'The picture of the Earth didn’t load. The links and numbers still work.';
    $('load').classList.add('failed');
    console.error(error);
    return;
  }
  sharpen()
    .catch((error) => console.warn('The sharper map did not load', error))
    .finally(() => {
      live.loaded = true;
    });
}
