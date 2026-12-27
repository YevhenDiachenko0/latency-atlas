// The still picture of the Earth that the page comes with. The camera waits there until the map draws its own Earth, so nothing jumps.
import { cam, STILL } from '../map/projection.ts';
import { $ } from './dom.ts';
import { type Flight, live } from './state.ts';

/** Puts the camera where the picture is. */
export function aimAtStill(): void {
  const picture = $('still').getBoundingClientRect();
  const stage = $('stage').getBoundingClientRect();
  Object.assign(cam, {
    m: 1,
    r: 0,
    ox: 0,
    oy: 0,
    lon: STILL.lon,
    lat: STILL.lat,
    k: picture.width / 2,
    cx: picture.left + picture.width / 2 - stage.left,
    cy: picture.top + picture.height / 2 - stage.top,
  });
  if (live.flight) Object.assign(live.flight.from, cam);
}

let holding = true;
/** The flight that starts at the picture. Any other one comes from the visitor. */
let first: Flight | null = null;
/** How long the camera has waited, in ms. */
let waited = 0;

/** True while the camera has to stay at the picture. The visitor can always move it, and then the picture goes. */
export function holdCamera(dt: number): boolean {
  if (!holding) return false;
  first ??= live.flight;
  waited += dt;
  const load = $('load');
  if (live.flight && live.flight === first && !load.hidden && !load.classList.contains('failed')) return true;
  holding = false;
  $('still').classList.add('gone');
  return false;
}

export const isHeld = (): boolean => holding;
/** The Earth takes so long that the message starts without it. */
export const heldLong = (): boolean => holding && waited > 1500;
