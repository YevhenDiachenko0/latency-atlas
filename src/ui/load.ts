// Loads what the page doesn't need at once: first a light Earth, then the sources, the sharp lines and the sharp pictures.
import { setFacts } from '../data/facts.ts';
import { earth, relief } from '../map/earth.ts';
import { unpackLines } from '../map/land.ts';
import { allLinks } from '../model/routes.ts';
import type { Link } from '../types.ts';
import { earthCanvas } from './canvas.ts';
import { drawCard } from './card.ts';
import { $ } from './dom.ts';
import { drawTokyo } from './metro/tokyo.ts';
import { drawTriangles } from './metro/triangles.ts';
import { showAllNotes } from './notes.ts';
import { keepClock } from './playback.ts';
import { drawRadioList } from './radio.ts';
import { drawLinkList } from './sources.ts';
import { live } from './state.ts';
import { refresh } from './update.ts';

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

// ---------- pictures

/** Coast, height, shaded relief and city lights. */
type Picture = 'sdf' | 'elev' | 'shade' | 'night';
/** The offline file carries its pictures inside the page. */
const inPage = window.ATLAS ?? {};

async function request(name: string, tries = 3): Promise<Response> {
  try {
    const response = await fetch(inPage[name] ?? `${name}.webp`);
    if (!response.ok) throw new Error(`${name}.webp: ${response.status}`);
    return response;
  } catch (error) {
    if (tries < 2) throw error;
    await wait(400);
    return request(name, tries - 1);
  }
}
/** Loads one picture. `progress` learns the size of every piece in bytes. */
async function loadPicture(name: string, progress?: (bytes: number) => void): Promise<ImageBitmap> {
  const response = await request(name);
  if (!progress || !response.body) return createImageBitmap(await response.blob());
  const reader = response.body.getReader();
  const pieces: BlobPart[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pieces.push(value);
    progress(value.length);
  }
  return createImageBitmap(new Blob(pieces, { type: 'image/webp' }));
}

// ---------- the light Earth

/** The browser can draw the Earth with WebGL 2. */
let canDraw = false;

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
  canDraw = false;
  try {
    canDraw = earth.init(earthCanvas);
  } catch (error) {
    console.error(error);
  }
}

/** All light pictures together, in bytes. */
const LIGHT_SIZE = 410_000;
async function loadEarth(): Promise<void> {
  let loaded = 0;
  const light = (name: Picture): Promise<ImageBitmap> =>
    loadPicture(`${name}-s`, (bytes) => {
      loaded += bytes;
      const percent = Math.min(99, Math.round((loaded / LIGHT_SIZE) * 100));
      $('load').textContent = `Loading the Earth, ${percent}%`;
    });
  const [sdf, elev, shade, night] = await Promise.all([light('sdf'), light('elev'), light('shade'), light('night')]);
  relief.coasts = relief.read(sdf);
  relief.heights = relief.read(elev);
  for (const link of allLinks) if (link.m === 'fib') link.shore = shoreOf(link);
  if (canDraw) {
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

/** A piece of land or sea must be longer than this to count, in km. */
const SHORTEST_PIECE = 45;
/** The points of a cable where it leaves or reaches the coast. */
function shoreOf({ pts, cum }: Link): number[] {
  const onLand = pts.map(([lon, lat]) => relief.land(lon, lat));
  const last = pts.length - 1;
  const shore: number[] = [];
  let side = onLand[0];
  let i = 1;
  while (i <= last) {
    if (onLand[i] === side) {
      i++;
      continue;
    }
    let end = i;
    while (end <= last && onLand[end] === onLand[i]) end++;
    if (cum[Math.min(end, last)] - cum[i] > SHORTEST_PIECE) {
      shore.push(i);
      side = onLand[i];
    }
    i = end;
  }
  return shore;
}

// ---------- everything else

/** Loads a script that sets a value on `window`, unless the value is already there, as in the offline file. */
function loadScript(name: string, value: 'FACTS' | 'GEO'): Promise<void> {
  if (window[value]) return Promise.resolve();
  return new Promise((done, failed) => {
    const script = document.createElement('script');
    script.src = name;
    script.onload = () => done();
    script.onerror = failed;
    document.head.append(script);
  });
}

/** Loads the sources and writes them wherever the page names them. */
async function loadSources(): Promise<void> {
  await loadScript('facts.js', 'FACTS');
  setFacts(window.FACTS);
  const { scrollTop } = $('card');
  drawCard();
  $('card').scrollTop = scrollTop;
  drawLinkList();
  drawRadioList();
  showAllNotes();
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
function sharpPictures(): Picture[] {
  const gl = earthCanvas.getContext('webgl2');
  if (!gl || savesData()) return [];
  // The two largest pictures are 8,192 pixels wide, and small screens show no difference in the relief.
  const large = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192;
  const pictures: Picture[] = ['night'];
  if (large) pictures.push('sdf');
  if (large && Math.max(innerWidth, innerHeight) > 1000) pictures.push('shade');
  return pictures;
}

async function sharpen(): Promise<void> {
  await loadScript('geo.js', 'GEO');
  unpackLines();
  live.dirty = true;
  drawTriangles();
  drawTokyo();
  if (!canDraw) return;
  for (const name of sharpPictures()) {
    const picture = await loadPicture(`${name}-l`);
    await cameraRests();
    await earth.setPicture(name, picture);
    picture.close();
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
    console.error(error);
    return;
  }
  sharpen().catch((error) => console.warn('The sharper map did not load', error));
}
