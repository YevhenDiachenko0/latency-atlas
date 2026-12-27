/// <reference lib="dom" />
// Makes the pictures in src/stills/: the whole Earth from four sides, as src/map/stills.ts says. Each page of the map carries one inside, so it's there before the map draws its own.
//   node tools/pictures/still.ts
//   OUT=/some/folder node tools/pictures/still.ts    into another folder
// It needs Google Chrome and ffmpeg.

import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { STILLS, type Still, stillFor } from '../../src/map/stills.ts';
import { ROUTE_PAGES } from '../../src/text/pages.ts';
import { serve } from '../serve.ts';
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

/** A page that starts with this view. */
function pageWith(still: Still): string {
  const [name] =
    [...ROUTE_PAGES].find(([, pair]) => stillFor(...(pair.split('-') as [string, string])) === still) ?? [];
  if (!name)
    throw new Error(`No major route starts with the picture "${still.name}". Take it out of src/map/stills.ts.`);
  return name;
}

await withPage(async (_, folder) => {
  const chrome = await startChrome();
  const server = await serve(path.join(folder, 'site'), 0);
  // A server that listens on a port always has an address of this kind.
  const { port } = server.address() as AddressInfo;
  try {
    for (const still of STILLS) {
      const before = `Date.now = () => ${still.time}; (${stopTime})(); (${addStyle})(${JSON.stringify(STYLE)})`;
      const tab = await chrome.open({ width: SIZE, height: SIZE, scale: 2, before });
      await tab.open(`http://127.0.0.1:${port}/${pageWith(still)}/`);
      await untilSharp(tab);
      const png = path.join(folder, 'still.png');
      await tab.picture(png);
      await tab.close();
      const result = resultFile(`src/stills/${still.name}.webp`);
      const small = ['-vf', `scale=${SIZE}:${SIZE}:flags=lanczos`];
      ffmpeg('-i', png, ...small, '-c:v', 'libwebp', '-quality', '40', '-compression_level', '6', result);
      report(result);
    }
  } finally {
    server.close();
    await chrome.close();
  }
});
