/// <reference lib="dom" />
// Makes src/preview.jpg, 1200 by 630 pixels: the picture that other websites show beside a link to this one.
//   node tools/pictures/preview.ts
//   OUT=/some/folder node tools/pictures/preview.ts    into another folder
// It needs Google Chrome and ffmpeg.
import path from 'node:path';
import { startChrome } from './chrome.ts';
import { ffmpeg, MOMENT, report, resultFile, untilSharp, withPage } from './page.ts';

const ROUTE = '#nyc-tyo';
const WIDTH = 1200;
const HEIGHT = 630;

// ---------- what the page looks like in a picture

/**
 * Only the map with a title. The page keeps the route away from the buttons above and below the map.
 * Here they are invisible but still there, and the stage is wider than the picture, so the globe becomes smaller and moves to the right of the title.
 */
const STYLE = `
  html { overflow: hidden }
  #card, #tip, #later, .skip, #credit { display: none !important }
  #hero, #stage { width: 1560px !important; max-width: none !important }
  #head, #foot { display: block !important; visibility: hidden; position: absolute; box-sizing: border-box; padding: 0; overflow: hidden }
  #head { height: 208px }
  #foot { height: 210px }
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

await withPage(async (address, folder) => {
  const chrome = await startChrome();
  try {
    // With reduced motion the page shows the end of the race at once: every message has arrived.
    const before = `Date.now = () => ${MOMENT}`;
    const tab = await chrome.open({ width: WIDTH, height: HEIGHT, scale: 2, calm: true, before });
    await tab.open(address + ROUTE);
    await tab.run(addTitle);
    await tab.run(addStyle, STYLE);
    await tab.run(turn, 'v-globe', true);
    await tab.run(turn, 'sats', true);
    await tab.run(() => document.getElementById('stage')?.focus());
    // 0 shows the whole route, now in the room that the new style leaves.
    await tab.press('0');
    // Without the focus the map has no frame.
    await tab.run(() => document.getElementById('stage')?.blur());
    await untilSharp(tab);
    const png = path.join(folder, 'preview.png');
    await tab.picture(png);
    const result = resultFile('src/preview.jpg');
    ffmpeg('-i', png, '-vf', `scale=${WIDTH}:${HEIGHT}:flags=lanczos`, '-q:v', '3', result);
    report(result);
  } finally {
    await chrome.close();
  }
});
