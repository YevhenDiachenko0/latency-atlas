// Distances on the Earth and the speeds of a signal, from textbooks and data sheets.
// A point is [longitude, latitude] in degrees, as in the data. Lengths are in km, angles in radians.
import type { Point, Vector } from '../../src/types.ts';

/** Speed of light in km per ms: in a vacuum (exact), in air, in glass fiber and in hollow-core fiber. */
export const LIGHT = 299.792458;
export const IN_AIR = LIGHT / 1.0003;
export const IN_GLASS = LIGHT / 1.468;
export const IN_HOLLOW_FIBER = LIGHT * 0.997;

/** The WGS 84 ellipsoid: radius at the equator, flattening, and radius at the poles. */
export const EQUATOR = 6378.137;
export const FLATTENING = 1 / 298.257223563;
const POLE = EQUATOR * (1 - FLATTENING);
/** Mean radius of the Earth. */
export const MEAN_RADIUS = 6371.0088;

export const radians = (degrees: number): number => (degrees * Math.PI) / 180;
const degrees = (angle: number): number => (angle * 180) / Math.PI;

/** The direction from the center of the Earth to a point, as a vector of length 1. */
export function direction([lon, lat]: Point): Vector {
  const x = Math.cos(radians(lat)) * Math.cos(radians(lon));
  const y = Math.cos(radians(lat)) * Math.sin(radians(lon));
  return [x, y, Math.sin(radians(lat))];
}

/** Latitude on the sphere that Vincenty's formula works with. */
const reducedLatitude = (lat: number): number => Math.atan((1 - FLATTENING) * Math.tan(radians(lat)));

/**
 * Vincenty's inverse formula (Survey Review, 1975): the length of the shortest way and the direction in which it starts.
 * Null where the steps do not settle, which can happen for places on opposite sides of the Earth.
 */
export function shortestWay(p: Point, q: Point): { km: number; start: number } | null {
  if (p[0] === q[0] && p[1] === q[1]) return { km: 0, start: 0 };
  const u1 = reducedLatitude(p[1]);
  const u2 = reducedLatitude(q[1]);
  const [s1, c1, s2, c2] = [Math.sin(u1), Math.cos(u1), Math.sin(u2), Math.cos(u2)];
  const turn = q[0] - p[0];
  const lon = radians(turn - 360 * Math.round(turn / 360));
  let lambda = lon;
  for (let step = 0; step < 1000; step++) {
    const sinLambda = Math.sin(lambda);
    const cosLambda = Math.cos(lambda);
    const sin = Math.hypot(c2 * sinLambda, c1 * s2 - s1 * c2 * cosLambda);
    const cos = s1 * s2 + c1 * c2 * cosLambda;
    if (sin === 0) return { km: 0, start: 0 };
    const sigma = Math.atan2(sin, cos);
    const sinAlpha = (c1 * c2 * sinLambda) / sin;
    const cosAlpha2 = 1 - sinAlpha * sinAlpha;
    const mid = cosAlpha2 > 1e-14 ? cos - (2 * s1 * s2) / cosAlpha2 : 0;
    const k = (FLATTENING / 16) * cosAlpha2 * (4 + FLATTENING * (4 - 3 * cosAlpha2));
    const arc = sigma + k * sin * (mid + k * cos * (2 * mid * mid - 1));
    const next = lon + (1 - k) * FLATTENING * sinAlpha * arc;
    if (Math.abs(next) > Math.PI) return null;
    const settled = Math.abs(next - lambda) < 1e-13;
    lambda = next;
    if (!settled) continue;
    const u = (cosAlpha2 * (EQUATOR ** 2 - POLE ** 2)) / POLE ** 2;
    const a = 1 + (u / 16384) * (4096 + u * (u * (320 - 175 * u) - 768));
    const b = (u / 1024) * (256 + u * (u * (74 - 47 * u) - 128));
    const last = (b / 6) * mid * (4 * sin * sin - 3) * (4 * mid * mid - 3);
    const less = b * sin * (mid + (b / 4) * (cos * (2 * mid * mid - 1) - last));
    const start = Math.atan2(c2 * Math.sin(lambda), c1 * s2 - s1 * c2 * Math.cos(lambda));
    return { km: POLE * a * (sigma - less), start };
  }
  return null;
}

/** The point on a round Earth that lies this far from p, in this direction. */
function pointFrom([lon, lat]: Point, angle: number, heading: number): Point {
  const la = radians(lat);
  const y = Math.asin(Math.sin(la) * Math.cos(angle) + Math.cos(la) * Math.sin(angle) * Math.cos(heading));
  const east = Math.sin(heading) * Math.sin(angle) * Math.cos(la);
  const x = radians(lon) + Math.atan2(east, Math.cos(angle) - Math.sin(la) * Math.sin(y));
  return [degrees(x), degrees(y)];
}

const EIGHT_WAYS = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, -1, -1, 1, -1, -1, 1];

/** A second method: the best of all ways in two halves. It also works for places on opposite sides of the Earth. */
export function shortestWayInHalves(p: Point, q: Point): number {
  const total = (middle: Point): number => {
    const one = shortestWay(p, middle);
    const two = shortestWay(middle, q);
    return one && two ? one.km + two.km : Number.POSITIVE_INFINITY;
  };
  const [a, b] = [direction(p), direction(q)];
  const half = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / 2;
  let best = Number.POSITIVE_INFINITY;
  // Start half way in every direction, then go downhill in smaller and smaller steps.
  for (let heading = 0; heading < 360; heading += 20) {
    let middle = pointFrom(p, half, radians(heading));
    let km = total(middle);
    let step = 8;
    while (step > 1e-6 && km < best + 60) {
      let lower = false;
      for (let i = 0; i < EIGHT_WAYS.length && !lower; i += 2) {
        const lat = Math.max(-89.9, Math.min(89.9, middle[1] + EIGHT_WAYS[i + 1] * step));
        const next: Point = [middle[0] + EIGHT_WAYS[i] * step, lat];
        const nextKm = total(next);
        lower = nextKm < km;
        if (lower) {
          middle = next;
          km = nextKm;
        }
      }
      if (!lower) step /= 2;
    }
    best = Math.min(best, km);
  }
  return best;
}

/** Length of the shortest way over the ellipsoid. */
export const distance = (p: Point, q: Point): number => shortestWay(p, q)?.km ?? shortestWayInHalves(p, q);

/** How far north the shortest way climbs. By Clairaut's rule cos(latitude) x sin(direction) stays the same all the way. */
export function northernmostLatitude(p: Point, q: Point): number {
  const start = shortestWay(p, q)?.start ?? 0;
  return degrees(Math.acos(Math.abs(Math.sin(start)) * Math.cos(reducedLatitude(p[1]))));
}
