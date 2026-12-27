// The still pictures of the Earth in src/stills/. Each page of the map comes with one of them, so that something stands there before the map draws.
import { angleBetween, RAD, vectorOf } from '../model/geometry.ts';
import { route } from '../model/routes.ts';
import type { Point } from '../types.ts';

export interface Still {
  /** The name of its file. */
  name: string;
  /** The place in the middle of the picture, which shows the globe from edge to edge. */
  lon: number;
  lat: number;
  /** The moment of its sunlight. */
  time: number;
}

/** On December 27, 2026, at 10:30 UTC New York is dark with its city lights, and the sun shines on Africa. */
const MORNING = Date.UTC(2026, 11, 27, 10, 30);
const OVER_ATLANTIC = -42;
/** The sun moves on by one degree in this many ms. */
const DEGREE = 240_000;
/** All pictures have the same light: night in the west and day in the east. */
const still = (name: string, lon: number, lat: number): Still => ({
  name,
  lon,
  lat,
  time: MORNING - (lon - OVER_ATLANTIC) * DEGREE,
});

/** After a change, run `node tools/pictures/still.ts`. */
export const STILLS: Still[] = [
  still('atlantic', OVER_ATLANTIC, 26),
  still('eurasia', 68, 28),
  still('east-asia', 118, 20),
  still('pacific', -175, 40),
];

/** The picture that shows the fastest route between two cities best. */
export function stillFor(a: string, b: string): Still {
  const sum = [0, 0, 0];
  for (const { lon, lat } of route(a, b, 'clear').P) {
    const vector = vectorOf(lon, lat);
    for (let i = 0; i < 3; i++) sum[i] += vector[i];
  }
  const [x, y, z] = sum;
  const middle: Point = [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];
  const distance = ({ lon, lat }: Still): number => angleBetween(middle, [lon, lat]);
  return STILLS.reduce((nearest, next) => (distance(next) < distance(nearest) ? next : nearest));
}
