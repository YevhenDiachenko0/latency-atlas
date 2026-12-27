import { RAD, wrap } from './geometry.ts';

export function sunAt(t) {
  const d = t / 864e5 - 10957.5,
    g = (357.529 + 0.98560028 * d) * RAD,
    q = 280.459 + 0.98564736 * d,
    L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD,
    e = 23.439 * RAD;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)) / RAD,
    ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD,
    gmst = ((18.697374558 + 24.06570982441908 * d) % 24) * 15;
  return { lon: wrap(ra - gmst), lat: dec };
}
