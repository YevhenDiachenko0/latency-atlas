// Plans how the globe turns while news spreads from one city, so that the visitor sees every city light up or with its light on.
import type { Point } from '../types.ts';
import { angleBetween, RAD, turnTowards, vectorOf, wrapLongitude } from './geometry.ts';
import { pointOf } from './routes.ts';

/** A city and the time at which the news arrives there. */
export interface Arrival {
  id: string;
  ms: number;
}
/** Where the globe turns when the near side has the news, and when. */
export interface Turn {
  /** Time on the clock in ms. */
  at: number;
  /** Where the globe looks then. */
  lon: number;
  lat: number;
  /** After that it goes on in this direction and comes home around the Earth: 1 is east, -1 is west. */
  onward: 1 | -1;
}

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/** A city this far from the middle of the view, in radians, can still be seen well. It's 80 degrees. */
const WELL_SEEN = 1.4;
/** At this share of the time the globe turns anyway. Later it would miss the cities on the far side. */
const LATEST_TURN = 0.66;
/** The far view doesn't look from farther north or south than this, in degrees. */
const HIGHEST_VIEW = 25;
/** It may stand up to 40 degrees beside the middle of the far cities and up to 40 above or below it. The nearest places come first. */
const STEPS = [0, -10, 10, -20, 20, -30, 30, -40, 40];
const SHIFTS = STEPS.flatMap((east) => STEPS.map((north): Point => [east, north])).sort(
  (p, q) => Math.hypot(...p) - Math.hypot(...q),
);
/** Looks from this many places on the way home. */
const LOOKS = 10;

export const sees = (view: Point, id: string): boolean => angleBetween(view, pointOf(id)) < WELL_SEEN;

/** The views on the way home: from the far view on around the Earth. */
export function wayHome(far: Point, home: Point, onward: 1 | -1): Point[] {
  const way = turnTowards(far[0], home[0], onward);
  return Array.from({ length: LOOKS + 1 }, (_, i): Point => {
    const share = i / LOOKS;
    return [far[0] + way * share, far[1] + (home[1] - far[1]) * share];
  });
}

/** The middle of these cities, not too far north or south. */
function middleOf(ids: string[]): Point {
  const [x, y, z] = ids
    .map((id) => vectorOf(...pointOf(id)))
    .reduce((sum, point) => [sum[0] + point[0], sum[1] + point[1], sum[2] + point[2]], [0, 0, 0]);
  const lat = Math.atan2(z, Math.hypot(x, y)) / RAD;
  return [Math.atan2(y, x) / RAD, clamp(lat, -HIGHEST_VIEW, HIGHEST_VIEW)];
}

/**
 * `arrivals` starts with the nearest city in time, and `home` is the view on the city where the news starts.
 * One side of the globe can't show all cities. So it stays at home until the cities that only this side shows have the news, and then turns to the others.
 * At the end it goes once around the Earth, and each city passes by with its light on.
 */
export function turnOf(arrivals: Arrival[], home: Point): Turn {
  const [lon] = home;
  const waiting = arrivals.filter(({ id }) => !sees(home, id)).map(({ id }) => id);
  const [middleLon, middleLat] = middleOf(waiting);
  let best: Turn = { at: 0, lon: middleLon, lat: middleLat, onward: 1 };
  let fewest = Number.POSITIVE_INFINITY;
  for (const [east, north] of SHIFTS) {
    if (!fewest) break;
    const far: Point = [middleLon + east, clamp(middleLat + north, -HIGHEST_VIEW, HIGHEST_VIEW)];
    const onward = wrapLongitude(far[0] - lon) > 0 ? 1 : -1;
    const views = wayHome(far, home, onward);
    const missed = waiting.filter((id) => !views.some((view) => sees(view, id))).length;
    if (missed >= fewest) continue;
    fewest = missed;
    best = { at: 0, lon: wrapLongitude(far[0]), lat: far[1], onward };
  }
  const far: Point = [best.lon, best.lat];
  const onlyHere = arrivals.filter(({ id }) => sees(home, id) && !sees(far, id));
  const last = onlyHere[onlyHere.length - 1]?.ms ?? 0;
  return { ...best, at: Math.min(last, arrivals[arrivals.length - 1].ms * LATEST_TURN) };
}
