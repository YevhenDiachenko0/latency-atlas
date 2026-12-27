// Where the controls stand on wide and narrow windows, and how large the canvases are.
import { flyToTarget, target } from '../map/camera.ts';
import { measureMapPanels } from '../map/names.ts';
import { cam } from '../map/projection.ts';
import { earthCanvas, effectsCanvas, networkCanvas } from './canvas.ts';
import { drawCard } from './card.ts';
import { $, wide } from './dom.ts';
import { wake } from './frames.ts';
import { storyRoom } from './lesson.ts';
import { drawTokyo } from './metro/tokyo.ts';
import { drawTriangles } from './metro/triangles.ts';
import { currentRace, drawRace } from './race.ts';
import { live, S } from './state.ts';
import { showStatus } from './status.ts';

/** On narrow windows the map controls move into the race panel, and the rarely used ones into a drawer. */
export function arrange(): void {
  if (wide.matches) {
    $('tools').append($('rad'), $('sats'), $('view'), $('zoom'));
    $('jplay').append($('pace'));
    $('jbox').after($('more'));
  } else {
    $('jbar').append($('rad'), $('sats'), $('opt'));
    $('xtra').append($('view'), $('zoom'), $('pace'), $('more'));
  }
}

/** Most pixels of a canvas per pixel of the page. More would cost time and nobody would see it. */
let sharpest = 2;

/** Gives the canvases the size of the stage. */
export function fitStage(force = false): void {
  const { width, height } = $('stage').getBoundingClientRect();
  const same = width === cam.w && height === cam.h;
  const density = Math.min(sharpest, devicePixelRatio || 1);
  if (same && density === live.dpr && !force) return;
  live.dpr = density;
  cam.w = width;
  cam.h = height;
  for (const canvas of [earthCanvas, networkCanvas, effectsCanvas]) {
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
  }
  // When the page starts there is nothing to draw yet.
  if (live.R.mode) {
    drawRace();
    measureMapPanels();
    if (!same) aimAgain();
  }
  live.dirty = true;
}
/** The same view for another size, at once or as the new end of a flight. */
function aimAgain(): void {
  const aim = target();
  if (live.flight) Object.assign(live.flight.to, aim);
  else Object.assign(cam, { m: S.view, r: 0 }, aim);
}

/** Draws with fewer pixels, for a device that can't keep up. False if that is no longer possible. */
export function drawCoarser(): boolean {
  if (sharpest <= 1 || devicePixelRatio <= 1) return false;
  sharpest -= 0.5;
  fitStage(true);
  return true;
}

/** Redraws what depends on the size of the window, and notices whether the map is on the screen. */
export function watchLayout(): void {
  wide.addEventListener('change', () => {
    arrange();
    drawCard();
    showStatus();
    drawRace();
    measureMapPanels();
    flyToTarget(1);
  });
  matchMedia('(max-width:560px)').addEventListener('change', () => {
    drawTriangles();
    drawTokyo();
  });
  new ResizeObserver(() => {
    fitStage();
    storyRoom();
  }).observe($('stage'));
  new ResizeObserver(() => {
    if (currentRace && $('jbox').clientWidth !== currentRace.w) drawRace();
  }).observe($('jbox'));
  new IntersectionObserver((entries) => {
    live.seen = entries.some((entry) => entry.isIntersecting);
    wake();
  }).observe($('hero'));
}
