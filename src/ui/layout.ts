// How large the canvases are, and what is drawn again when the window changes.
import { flyToTarget, target } from '../map/camera.ts';
import { measureMapPanels } from '../map/names.ts';
import { cam } from '../map/projection.ts';
import { earthCanvas, effectsCanvas, networkCanvas } from './canvas.ts';
import { drawCard } from './card.ts';
import { $, wide } from './dom.ts';
import { wake } from './frames.ts';
import { currentRace, drawRace } from './race.ts';
import { live, S } from './state.ts';
import { showStatus } from './status.ts';
import { aimAtStill, isHeld } from './still.ts';

/** Most pixels of a canvas per pixel of the page. More would cost time and nobody would see it. */
let sharpest = 2;

/** Gives the canvases the size of the stage. */
export function fitStage(force = false): void {
  const { width, height } = $('stage').getBoundingClientRect();
  // In the offline file the map is hidden while the deck shows.
  if (!width) return;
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
  if (isHeld()) aimAtStill();
  else if (!live.flight) Object.assign(cam, { m: S.view, r: 0 }, aim);
}

/** Draws with fewer pixels, for a device that can't keep up. False if that is no longer possible. */
export function drawCoarser(): boolean {
  if (live.dpr <= 1) return false;
  sharpest = Math.max(1, live.dpr - 0.5);
  fitStage(true);
  return true;
}
/** Takes the last step to fewer pixels back. */
export function drawSharper(): void {
  sharpest += 0.5;
  fitStage(true);
}

/** Redraws what depends on the size of the window, and notices whether the map is on the screen. */
export function watchLayout(): void {
  wide.addEventListener('change', () => {
    drawCard();
    showStatus();
    drawRace();
    measureMapPanels();
    // During the start the camera waits at the still picture.
    if (!isHeld()) flyToTarget(1);
  });
  new ResizeObserver(() => fitStage()).observe($('stage'));
  new ResizeObserver(() => {
    if (currentRace && $('jbox').clientWidth !== currentRace.w) drawRace();
  }).observe($('jbox'));
  new IntersectionObserver((entries) => {
    live.seen = entries.some((entry) => entry.isIntersecting);
    wake();
  }).observe($('hero'));
}
