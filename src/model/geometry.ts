// Distances and lines on the Earth. Points are [longitude, latitude] in degrees, distances are in km.
import type { Line, Point, Vector } from '../types.ts';

export const RAD = Math.PI / 180;

/** Speed of light in km per ms: in a vacuum, in air and in glass fiber. */
export const LIGHT = 299.792458;
export const AIR = LIGHT / 1.0003;
export const GLASS = LIGHT / 1.468;

/** Mean radius of the Earth. */
export const EARTH_RADIUS = 6371.0088;
/** Radius at the equator and flattening of the WGS 84 ellipsoid. */
export const EQUATOR_RADIUS = 6378.137;
export const FLATTENING = 1 / 298.257223563;

/** Brings a longitude into the range from -180 to 180. */
export const wrapLongitude = (degrees: number): number => ((((degrees + 540) % 360) + 360) % 360) - 180;

/** The direction from the center of the Earth to a point, as a vector of length 1. */
export function vectorOf(lon: number, lat: number): Vector {
  const a = lon * RAD;
  const b = lat * RAD;
  return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
}

/** Angle between two points, seen from the center of the Earth, in radians. */
export function angleBetween(p: Point, q: Point): number {
  const [a, b, c] = vectorOf(p[0], p[1]);
  const [d, e, f] = vectorOf(q[0], q[1]);
  return Math.atan2(Math.hypot(b * f - c * e, c * d - a * f, a * e - b * d), a * d + b * e + c * f);
}

const reducedLatitude = (lat: number): number => Math.atan((1 - FLATTENING) * Math.tan(lat * RAD));

/** The shortest way over the real, slightly flattened Earth: Vincenty's formula on the WGS 84 ellipsoid. */
export function kmBetween(p: Point, q: Point): number {
  const L = wrapLongitude(q[0] - p[0]) * RAD;
  const u1 = reducedLatitude(p[1]);
  const u2 = reducedLatitude(q[1]);
  const sinU1 = Math.sin(u1);
  const cosU1 = Math.cos(u1);
  const sinU2 = Math.sin(u2);
  const cosU2 = Math.cos(u2);
  let lambda = L;
  let sinSigma = 0;
  let cosSigma = 0;
  let sigma = 0;
  let cosSqAlpha = 0;
  let cos2SigmaM = 0;
  for (let i = 0; i < 500; i++) {
    const sinLambda = Math.sin(lambda);
    const cosLambda = Math.cos(lambda);
    sinSigma = Math.hypot(cosU2 * sinLambda, cosU1 * sinU2 - sinU1 * cosU2 * cosLambda);
    if (sinSigma < 1e-12) return 0;
    cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosLambda;
    sigma = Math.atan2(sinSigma, cosSigma);
    const sinAlpha = (cosU1 * cosU2 * sinLambda) / sinSigma;
    cosSqAlpha = 1 - sinAlpha * sinAlpha;
    cos2SigmaM = cosSqAlpha > 1e-12 ? cosSigma - (2 * sinU1 * sinU2) / cosSqAlpha : 0;
    const k = (FLATTENING / 16) * cosSqAlpha * (4 + FLATTENING * (4 - 3 * cosSqAlpha));
    const inner = cos2SigmaM + k * cosSigma * (2 * cos2SigmaM * cos2SigmaM - 1);
    const next = L + (1 - k) * FLATTENING * sinAlpha * (sigma + k * sinSigma * inner);
    const change = Math.abs(next - lambda);
    lambda = next;
    if (change < 1e-12) break;
  }
  const uSq = cosSqAlpha * (1 / (1 - FLATTENING) ** 2 - 1);
  const A = 1 + (uSq / 16384) * (4096 + uSq * (uSq * (320 - 175 * uSq) - 768));
  const B = (uSq / 1024) * (256 + uSq * (uSq * (74 - 47 * uSq) - 128));
  const m2 = cos2SigmaM * cos2SigmaM;
  const tail = cosSigma * (2 * m2 - 1) - (B / 6) * cos2SigmaM * (4 * sinSigma * sinSigma - 3) * (4 * m2 - 3);
  return EQUATOR_RADIUS * (1 - FLATTENING) * A * (sigma - B * sinSigma * (cos2SigmaM + (B / 4) * tail));
}

/** Points along the great circle, both ends included, so one more than the number of steps. */
export function greatCircle(p: Point, q: Point, steps: number): Point[] {
  const a = vectorOf(p[0], p[1]);
  const b = vectorOf(q[0], q[1]);
  const angle = angleBetween(p, q);
  const sine = Math.sin(angle);
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const share = i / steps;
    const u = sine < 1e-9 ? 1 - share : Math.sin((1 - share) * angle) / sine;
    const v = sine < 1e-9 ? share : Math.sin(share * angle) / sine;
    const x = a[0] * u + b[0] * v;
    const y = a[1] * u + b[1] * v;
    const z = a[2] * u + b[2] * v;
    points.push([Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]);
  }
  return points;
}

/** A line through all given points with enough points in between to look round on the globe. */
export function smoothLine(via: Point[]): Line {
  const pts: Point[] = [via[0]];
  const cum = [0];
  for (let i = 1; i < via.length; i++) {
    const length = kmBetween(via[i - 1], via[i]);
    const step = Math.max(12, Math.min(45, length / 24));
    const steps = Math.max(1, Math.min(90, Math.ceil(length / step)));
    const arc = greatCircle(via[i - 1], via[i], steps);
    for (let j = 1; j <= steps; j++) {
      pts.push(arc[j]);
      cum.push(cum[cum.length - 1] + length / steps);
    }
  }
  return { pts, cum, km: cum[cum.length - 1] };
}

/** Cuts the corners twice (Chaikin's method). The ends stay where they are. */
function soft(via: Point[]): Point[] {
  let line = via;
  for (let round = 0; round < 2; round++) {
    const softer = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const arc = greatCircle(line[i], line[i + 1], 4);
      if (i > 0) softer.push(arc[1]);
      if (i < line.length - 2) softer.push(arc[3]);
    }
    softer.push(line[line.length - 1]);
    line = softer;
  }
  return line;
}

/** The path of a cable: round corners, but the length of the straight pieces. */
export function cableLine(via: Point[]): Line {
  const straight = smoothLine(via);
  if (via.length < 3) return straight;
  const round = smoothLine(soft(via));
  const factor = straight.km / round.km;
  return { pts: round.pts, cum: round.cum.map((v) => v * factor), km: straight.km };
}

/** Degrees from one longitude to another, the short way or in this direction: 1 is east, -1 is west. */
export function turnTowards(from: number, to: number, onward?: 1 | -1): number {
  const way = wrapLongitude(to - from);
  return onward && way * onward < 0 ? way + 360 * onward : way;
}
