/// <reference lib="dom" />
// Makes src/still.webp: the whole Earth as a small picture. The map page carries it inside, so it's there before the map draws its own.
//   node tools/pictures/still.ts
//   OUT=/some/folder node tools/pictures/still.ts    into another folder
// It needs Google Chrome and ffmpeg.
import path from 'node:path';
import { STILL } from '../../src/map/projection.ts';
import { startChrome } from './chrome.ts';
import { ffmpeg, report, resultFile, untilSharp, withPage } from './page.ts';

/** Pixels of the finished picture. It's recorded twice as large. */
const SIZE = 640;

/** Only the Earth. */
const STYLE = `
  #hero::before, #hero::after { display: none }
  #hero > :not(#stage), #stage > :not(#gl) { visibility: hidden !important }
  #stage { width: ${SIZE}px !important; height: ${SIZE}px !important }
  #still { inset: 0 !important; width: 100% !important; translate: none !important }`;

/** Runs in the page before its own scripts. The time between two frames is almost nothing, so the camera stays where it starts. */
function stopTime(): void {
  const ask = window.requestAnimationFrame.bind(window);
  let now = 0;
  window.requestAnimationFrame = (run) =>
    ask(() => {
      now += 1e-6;
      run(now);
    });
}
/** Runs there too, because the style has to be in the page before the camera looks for its place. */
function addStyle(css: string): void {
  new MutationObserver((_, observer) => {
    if (!document.body) return;
    observer.disconnect();
    const style = document.createElement('style');
    style.textContent = css;
    document.body.append(style);
  }).observe(document, { childList: true, subtree: true });
}

await withPage(async (address, folder) => {
  const chrome = await startChrome();
  try {
    const before = `Date.now = () => ${STILL.time}; (${stopTime})(); (${addStyle})(${JSON.stringify(STYLE)})`;
    const tab = await chrome.open({ width: SIZE, height: SIZE, scale: 2, before });
    await tab.open(address);
    await untilSharp(tab);
    const png = path.join(folder, 'still.png');
    await tab.picture(png);
    const result = resultFile('src/still.webp');
    const small = ['-vf', `scale=${SIZE}:${SIZE}:flags=lanczos`];
    ffmpeg('-i', png, ...small, '-c:v', 'libwebp', '-quality', '40', '-compression_level', '6', result);
    report(result);
  } finally {
    await chrome.close();
  }
});
