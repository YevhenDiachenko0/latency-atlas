// Loads what the map doesn't need at once: first the Earth, then the sources, the sharp lines and the sharp pictures.
import { setFacts } from '../data/facts.ts';
import firstEarth from '../data/first-earth.webp';
import { earth, relief, type TextureName } from '../map/earth.ts';
import { unpackLines } from '../map/land.ts';
import { type Picture, pictureOf, readPicture } from '../map/pictures.ts';
import { earthCanvas } from './canvas.ts';
import { drawCard } from './card.ts';
import { $ } from './dom.ts';
import { nextFrame, wait } from './frames.ts';
import { keepClock } from './playback.ts';
import { drawRace } from './race.ts';
import { addressOf, loadScript } from './script.ts';
import { live, S } from './state.ts';
import { isHeld, showMap } from './still.ts';
import { refresh } from './update.ts';

// ---------- pictures

/** The offline file carries its pictures inside the page. */
const inPage = window.ATLAS ?? {};

/** The page has asked for the first pictures before this script was there. Each answer can be read only once. */
const early = window.EARLY ?? {};

async function request(name: string, tries = 3): Promise<Response> {
  const answer = early[name] ?? fetch(inPage[name] ?? addressOf(`${name}.webp`));
  delete early[name];
  try {
    const response = await answer;
    if (!response.ok) throw new Error(`${name}.webp: ${response.status}`);
    return response;
  } catch (error) {
    if (tries < 2) throw error;
    await wait(400);
    return request(name, tries - 1);
  }
}
const loadPicture = async (name: string): Promise<Picture> => pictureOf(await (await request(name)).blob());

// ---------- the first Earth

/** The browser can draw the Earth with WebGL 2. The answer comes when the graphics card is ready. */
let canDraw = Promise.resolve(false);
/** A small Earth that comes inside this script, so that nobody waits for a download. One file has the four pictures below each other. */
let small: Promise<Picture>;

/** Prepares the drawing of the Earth. Without it the map still shows links and cities. */
export function startEarth(): void {
  prepareEarth();
  earthCanvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    earth.ready = false;
  });
  earthCanvas.addEventListener('webglcontextrestored', () => {
    earth.textures = {};
    earth.widths = {};
    prepareEarth();
    // The pictures were there once, so a failure here only means that the small ones stay.
    loadEarth()
      .then(sharpen)
      .catch(() => {});
  });
}
function prepareEarth(): void {
  canDraw = earth.init(earthCanvas).catch((error) => {
    console.error(error);
    return false;
  });
  small = fetch(firstEarth)
    .then((file) => file.blob())
    .then(readPicture);
}

const PICTURES: TextureName[] = ['sdf', 'elev', 'shade', 'night'];

/** Waits until nothing moves the map, because new detail would make it stutter. */
async function mapRests(): Promise<void> {
  while (isHeld() || live.flight || performance.now() - live.movedAt < 400) await wait(100);
  await nextFrame();
}

/** Puts the small Earth on the globe. */
async function putSmallEarth(): Promise<void> {
  const { width, height, samples } = await small;
  if (!(await canDraw)) return;
  const rows = height / PICTURES.length;
  const size = width * rows;
  for (const [i, name] of PICTURES.entries()) {
    const picture = { width, height: rows, samples: samples.subarray(i * size, (i + 1) * size) };
    await earth.setPicture(name, picture, false);
  }
  live.dirty = true;
}

/** Loads a picture in the size for the whole Earth. It takes the place of the small one: at once behind the still picture, and softly later. */
async function putPicture(name: TextureName, first: Promise<void>): Promise<void> {
  const picture = await loadPicture(`${name}-s`);
  if (name === 'sdf') relief.coasts = picture.samples;
  if (name === 'elev') relief.heights = picture.samples;
  await first;
  if (!(await canDraw)) return;
  const softly = !isHeld();
  // At most one picture for each frame.
  await (softly ? mapRests() : nextFrame());
  await earth.setPicture(name, picture, softly);
  live.dirty = true;
}

/** Loads borders, rivers and coasts as lines. */
async function loadLines(): Promise<void> {
  await loadScript('geo.js', 'GEO');
  if (!isHeld()) await mapRests();
  unpackLines();
  live.dirty = true;
}

/** Now land and sea are known: for the side view of the race, and for radio links that would be possible in theory. */
function useCoasts(): void {
  if (S.theory && !S.pick) {
    refresh();
    keepClock();
  } else drawRace();
  live.dirty = true;
}

/** The map waits this long for the shading of the ground after the other pictures, in ms. */
const WAIT_FOR_SHADE = 300;
/** On a very slow network the map appears with the small Earth after this time, in ms. */
const LONGEST_WAIT = 1500;

/** Loads the Earth. It's done when the map can appear in one piece. */
async function loadEarth(): Promise<void> {
  const first = putSmallEarth().catch((error) => console.warn('The small Earth did not load', error));
  const put = (name: TextureName): Promise<void> =>
    putPicture(name, first).catch((error) => console.warn('A finer picture of the Earth did not load', error));
  const land = Promise.all([put('sdf'), put('elev')]).then(useCoasts);
  const lights = put('night');
  // The shading is by far the largest one. The page has already asked for the others, so it comes last.
  const shading = put('shade');
  const finer = Promise.all([land, lights]).then(() => Promise.race([shading, wait(WAIT_FOR_SHADE)]));
  // A browser that can't draw the Earth shows the coasts as lines.
  if (!(await canDraw)) return loadLines();
  await Promise.race([finer, first.then(() => wait(LONGEST_WAIT))]);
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
  await loadLines();
  if (!(await canDraw)) return;
  for (const name of sharpPictures()) {
    const picture = await loadPicture(`${name}-l`);
    await mapRests();
    await earth.setPicture(name, picture, true, mapRests);
    live.dirty = true;
  }
}

/** Loads everything, in the order in which the visitor needs it. */
export async function loadMap(): Promise<void> {
  await loadEarth().catch((error) => console.warn('The Earth did not load', error));
  await nextFrame();
  await earth.drawn();
  const shown = showMap();
  loadSources().catch(() => console.warn('The source list did not load'));
  await shown;
  sharpen()
    .catch((error) => console.warn('The sharper map did not load', error))
    .finally(() => {
      live.loaded = true;
    });
}
