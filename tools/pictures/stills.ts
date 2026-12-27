/// <reference lib="dom" />
// Makes the still pictures, 1200 by 630 pixels: src/preview.jpg for links to the page, and pages/img/ for the pages about a pair of cities.
//   node tools/pictures/stills.ts                     all of them
//   node tools/pictures/stills.ts preview nyc-lon     some of them
//   OUT=/some/folder node tools/pictures/stills.ts    into another folder
// It needs Google Chrome and ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import { city } from '../../src/model/routes.ts';
import { type Chrome, startChrome, type Tab } from './chrome.ts';
import { ffmpeg, MOMENT, report, resultFile, root, untilSharp, withPage } from './page.ts';

/** The part of pages/pairs.json that concerns the picture. */
interface Pair {
  a: string;
  b: string;
  /** False leaves out the satellites. */
  sats?: boolean;
  /** Keys to press after the page has framed the route, such as ["ArrowLeft", "-"]. */
  keys?: string[];
}

const WIDTH = 1200;
const HEIGHT = 630;

// ---------- what the page looks like in a picture

/** Only the map, without the texts and buttons around it. */
const ONLY_THE_MAP = `
  :root { --top: 0px !important }
  html { overflow: hidden }
  #burn, #card, #head, #foot, #toc, #tip, #later, .skip { display: none !important }`;

/**
 * The page keeps the route away from the buttons above and below the map.
 * Here they are invisible but still there, and the stage is wider than the picture, so the globe becomes smaller and moves to the right of the title.
 */
const ROOM_FOR_THE_TITLE = `
  #hero, #stage { width: 1560px !important; max-width: none !important }
  #head, #foot { display: block !important; visibility: hidden; position: absolute; box-sizing: border-box; padding: 0; overflow: hidden }
  #head { height: 208px }
  #foot { height: 172px }
  #title { position: absolute; left: 64px; top: 58px; z-index: 9; color: #fff }
  #title b { display: block; font-size: 88px; font-weight: 300; letter-spacing: -.045em; line-height: 1 }
  #title p { font-size: 28px; line-height: 1.3; margin: 22px 0 0; color: #dcebf7; letter-spacing: -.01em }
  #colors { position: absolute; left: 64px; bottom: 50px; z-index: 9; display: grid; gap: 9px; font-size: 22px; color: #e6f2fb; font-weight: 500 }
  #colors i { display: inline-block; width: 34px; height: 4px; border-radius: 2px; margin-right: 12px; vertical-align: 6px }`;

/** Runs in the page: writes the title and the meaning of the colors on the preview. */
function addTitle(): void {
  const title = document.createElement('div');
  title.id = 'title';
  const name = document.querySelector('h1')?.textContent ?? '';
  title.innerHTML = `<b>${name.replace(/ (?=\S+$)/, '<br>')}</b><p>How fast does a price<br>cross the world?</p>`;
  const colors = document.createElement('div');
  colors.id = 'colors';
  const meaning = [
    ['#ff5c8a', 'microwave towers'],
    ['#ffb877', 'shortwave radio'],
    ['#8fd3ff', 'cable'],
    ['#a98dff', 'satellites (simulated)'],
  ];
  colors.innerHTML = meaning
    .map(([color, words]) => `<span><i style="background:${color}"></i>${words}</span>`)
    .join('');
  document.getElementById('hero')?.append(title, colors);
}

const addStyle = (css: string): void => {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
};

/** Runs in the page: presses a button that shows if something is on, unless it's already as wanted. */
const turn = (id: string, on: boolean): void => {
  const button = document.getElementById(id);
  if (button?.getAttribute('aria-pressed') !== String(on)) button?.click();
};

// ---------- one picture

async function takeStill(tab: Tab, address: string, pair: Pair, isPreview: boolean, file: string): Promise<void> {
  await tab.open(`${address}#${pair.a}-${pair.b}`);
  if (isPreview) await tab.run(addTitle);
  await tab.run(addStyle, isPreview ? ONLY_THE_MAP + ROOM_FOR_THE_TITLE : ONLY_THE_MAP);
  await tab.run(turn, 'v-globe', true);
  await tab.run(turn, 'sats', pair.sats !== false);
  await tab.run(() => document.getElementById('stage')?.focus());
  // 0 shows the whole route, now in the room that the new style leaves.
  for (const key of ['0', ...(pair.keys ?? [])]) await tab.press(key);
  // Without the focus the map has no frame.
  await tab.run(() => document.getElementById('stage')?.blur());
  await untilSharp(tab);
  await tab.picture(file);
}

async function makeStill(chrome: Chrome, address: string, folder: string, name: string, pair: Pair): Promise<void> {
  const isPreview = name === 'preview';
  // With reduced motion the page shows the end of the race at once: every message has arrived.
  const before = `Date.now = () => ${MOMENT}`;
  const tab = await chrome.open({ width: WIDTH, height: HEIGHT, scale: 2, calm: true, before });
  const png = path.join(folder, `${name}.png`);
  await takeStill(tab, address, pair, isPreview, png);
  await tab.close();
  const result = resultFile(isPreview ? 'src/preview.jpg' : `pages/img/${fileName(pair)}.jpg`);
  ffmpeg('-i', png, '-vf', `scale=${WIDTH}:${HEIGHT}:flags=lanczos`, '-q:v', '3', result);
  report(result);
}

/** New York and London become new-york-london, as in the address of their page. */
function fileName({ a, b }: Pair): string {
  const words = `${city[a].n} ${city[b].n}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return words
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// ---------- all pictures

// The file is written by hand in this shape.
const pairs = JSON.parse(fs.readFileSync(path.join(root, 'pages/pairs.json'), 'utf8')) as Pair[];
const nameOf = ({ a, b }: Pair): string => `${a}-${b}`;

function pairOf(name: string): Pair {
  if (name === 'preview') return { a: 'nyc', b: 'tyo' };
  const [a, b] = name.split('-');
  const pair = pairs.find((one) => nameOf(one) === name) ?? { a, b };
  if (!city[pair.a] || !city[pair.b]) throw new Error(`No pair of cities is called ${name}. Write it like nyc-lon.`);
  return pair;
}

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : ['preview', ...pairs.map(nameOf)];
const todo = names.map((name) => ({ name, pair: pairOf(name) }));
await withPage(async (address, folder) => {
  const chrome = await startChrome();
  try {
    for (const { name, pair } of todo) await makeStill(chrome, address, folder, name, pair);
  } finally {
    await chrome.close();
  }
});
