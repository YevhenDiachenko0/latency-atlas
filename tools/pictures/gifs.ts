/// <reference lib="dom" />
// Records the moving pictures of the README into docs/.
//   node tools/pictures/gifs.ts                     all of them
//   node tools/pictures/gifs.ts race rain           some of them
//   OUT=/some/folder node tools/pictures/gifs.ts    into another folder
// It needs Google Chrome and ffmpeg. The page gets a clock of its own (recorder.ts), so the result is always the same.
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as nap } from 'node:timers/promises';
import { type Chrome, startChrome, type Tab } from './chrome.ts';
import { ffmpeg, MOMENT, report, resultFile, untilSharp, withPage } from './page.ts';
import { installRecorder } from './recorder.ts';

/** Size of the pictures. */
const WIDTH = 951;
const HEIGHT = 585;
/** Time between two pictures, and between two steps of the page, in ms. */
const PICTURE_STEP = 70;
const PAGE_STEP = 14;
/** Time between two letters. */
const LETTER = 140;
/** Height of the bar at the top of the page. */
const BAR = 62;

/** What the visitor does, and when, in ms after the start. */
type Action = { at: number } & ({ move: string } | { click: string } | { type: string });

interface Scene {
  address: string;
  ms: number;
  actions?: Action[];
  /** The scene shows the map, so the message starts anew at the beginning. */
  onMap?: boolean;
  /** This element stands at the top of the picture. */
  top?: string;
  /** Below 1 the picture shows more of the page. */
  zoom?: number;
  /** Other time between two pictures, and other width, for a smaller file. */
  step?: number;
  width?: number;
}

const RAIN = '#wx [data-k=rain]';
const NEXT = '#st-next';
const SEARCH = '#ledq';
const THIRD_LINK = '#ledger details:nth-child(3) summary';

const SCENES: Record<string, Scene> = {
  race: { address: '#nyc-tyo', ms: 7700, onMap: true },
  rain: {
    address: '#chi-nyc',
    ms: 9100,
    onMap: true,
    actions: [
      { at: 1900, move: RAIN },
      { at: 2800, click: RAIN },
    ],
  },
  news: { address: '#shock-nyc', ms: 10500, onMap: true, step: 100, width: 720 },
  price: {
    address: '#story',
    ms: 11900,
    zoom: 0.8,
    top: '#story .units',
    actions: [
      { at: 300, move: NEXT },
      { at: 1200, click: NEXT },
      { at: 3300, click: NEXT },
      { at: 5700, click: NEXT },
      { at: 8300, click: NEXT },
    ],
  },
  links: {
    address: '#links',
    ms: 9100,
    zoom: 0.85,
    top: '#links .tabs',
    actions: [
      { at: 300, move: SEARCH },
      { at: 1200, click: SEARCH },
      { at: 1400, type: 'Chicago' },
      { at: 2900, move: THIRD_LINK },
      { at: 3900, click: THIRD_LINK },
    ],
  },
};

/** Sets the clock of the map to 0 and lets it stand there, with the keys that the race panel knows. */
async function rewind(tab: Tab): Promise<void> {
  await tab.run(() => document.getElementById('jbox')?.focus());
  await tab.press('PageDown', 10);
  await tab.run(() => document.getElementById('jbox')?.blur());
  // When the news is far away, the globe has turned to the other side. Now it turns back.
  await nap(3000);
}

/** Each action becomes one or, for a word, several short ones. */
function shortActions(actions: Action[]): Action[] {
  const letters = (action: Action): Action[] =>
    'type' in action ? [...action.type].map((type, i) => ({ at: action.at + i * LETTER, type })) : [action];
  return actions.flatMap(letters);
}

async function act(tab: Tab, action: Action): Promise<void> {
  if ('move' in action) await tab.run((selector) => window.recorder.pointAt(selector), action.move);
  else if ('type' in action) await tab.type(action.type);
  else {
    await tab.run(() => window.recorder.ring());
    await tab.click(action.click);
  }
}

/** Takes the pictures of a scene, one file for each. */
async function takePictures(tab: Tab, address: string, scene: Scene, folder: string): Promise<void> {
  const { ms, actions = [], onMap = false, top, step = PICTURE_STEP } = scene;
  await tab.open(address + scene.address);
  await untilSharp(tab);
  if (onMap) await rewind(tab);
  if (top) {
    await tab.run(
      (selector, bar) => {
        const y = document.querySelector(selector)?.getBoundingClientRect().top ?? 0;
        scrollTo({ top: y + scrollY - bar, behavior: 'instant' });
      },
      top,
      BAR,
    );
    await nap(900);
  }
  await tab.run(() => window.recorder.freeze());
  if (onMap) await tab.run(() => document.getElementById('play')?.click());

  const all = shortActions(actions);
  const pageSteps = Math.round(step / PAGE_STEP);
  for (let i = 0; i < Math.round(ms / step); i++) {
    const time = i * step;
    const due = all.filter(({ at }) => at > time - step && at <= time);
    for (const action of due) await act(tab, action);
    await tab.run(
      (count, stepMs) => {
        for (let k = 0; k < count; k++) window.recorder.step(stepMs);
        return window.recorder.painted();
      },
      pageSteps,
      step / pageSteps,
    );
    await tab.picture(path.join(folder, `${String(i).padStart(4, '0')}.png`), { optimizeForSpeed: true });
  }
}

/** Joins the pictures. All of them share one list of 200 colors, which keeps the file small. */
function join(folder: string, { width = WIDTH, step = PICTURE_STEP }: Scene, result: string): void {
  const filter = [
    `[0]scale=${width}:-2:flags=lanczos,split[a][b]`,
    '[a]palettegen=max_colors=200:stats_mode=full[p]',
    '[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
  ].join(';');
  const pictures = ['-framerate', String(1000 / step), '-i', path.join(folder, '%04d.png')];
  ffmpeg(...pictures, '-filter_complex', filter, '-loop', '0', result);
}

async function record(chrome: Chrome, address: string, folder: string, name: string): Promise<void> {
  const scene = SCENES[name];
  const { zoom = 1 } = scene;
  const size = { width: Math.round(WIDTH / zoom), height: Math.round(HEIGHT / zoom), scale: zoom };
  const tab = await chrome.open({ ...size, before: `(${installRecorder})(${MOMENT})` });
  const pictures = path.join(folder, name);
  fs.mkdirSync(pictures);
  await takePictures(tab, address, scene, pictures);
  await tab.close();
  const result = resultFile(`docs/${name}.gif`);
  join(pictures, scene, result);
  report(result);
}

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(SCENES);
for (const name of names)
  if (!SCENES[name]) throw new Error(`No scene is called ${name}. There are ${Object.keys(SCENES).join(', ')}.`);
await withPage(async (address, folder) => {
  const chrome = await startChrome();
  try {
    for (const name of names) await record(chrome, address, folder, name);
  } finally {
    await chrome.close();
  }
});
