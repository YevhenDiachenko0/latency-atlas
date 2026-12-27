// The still picture of the Earth that the page comes with. The map gets ready behind it, and then takes its place once: same place, same size, same light.
import { cam } from '../map/projection.ts';
import { stillFor } from '../map/stills.ts';
import { sunAt } from '../model/sun.ts';
import type { Vector } from '../types.ts';
import { ownRoute } from './address.ts';
import { $, calm } from './dom.ts';
import { wait, wake } from './frames.ts';
import { live, S } from './state.ts';

const [first, second] = ownRoute.split('-');
const picked = stillFor(first, second);

/** Puts the camera where the picture is. */
export function aimAtStill(): void {
  const picture = $('still').getBoundingClientRect();
  const stage = $('stage').getBoundingClientRect();
  Object.assign(cam, {
    m: 1,
    r: 0,
    ox: 0,
    oy: 0,
    lon: picked.lon,
    lat: picked.lat,
    k: picture.width / 2,
    cx: picture.left + picture.width / 2 - stage.left,
    cy: picture.top + picture.height / 2 - stage.top,
  });
  if (live.flight) Object.assign(live.flight.from, cam);
}

let holding = true;
/** True until the map has taken the place of the picture. Until then nothing may move it, or the ground and the cities would part. */
export const isHeld = (): boolean => holding;

/** Time in ms in which the map appears. The same as in map.css. */
const FADE = 500;
/** The map appears over the picture. Only then the camera leaves. */
export async function showMap(): Promise<void> {
  if (!holding) return;
  $('hero').classList.remove('early');
  $('load').hidden = true;
  await wait(FADE);
  holding = false;
  wake();
}

// ---------- light

/** The time in ms in which the light of the picture becomes the light of this moment. */
const SUNRISE = 2000;
const stillSun = sunAt(picked.time);
/** How far that change is, 0 to 1. With reduced motion the picture simply fades. */
let risen = calm ? 1 : 0;
/** Points to the sun. */
export const sunlight: Vector = [0, 0, 0];

/** Sets the light for this frame. True while it changes. */
export function moveSunlight(dt: number): boolean {
  const changes = risen < 1 && !holding;
  if (changes) risen = Math.min(1, risen + dt / SUNRISE);
  const share = risen * risen * (3 - 2 * risen);
  // A straight line between the two directions: one side grows dark while the other one grows bright, and no shadow runs around the Earth.
  for (let i = 0; i < 3; i++) sunlight[i] = stillSun[i] + (S.sun[i] - stillSun[i]) * share;
  return changes;
}
