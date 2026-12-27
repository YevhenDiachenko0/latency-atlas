// The camera and the projection that every layer of the map shares.
// Two views, blended by cam.m: 0 is the flat Equal Earth map, 1 is the globe.
import { RAD, wrapLongitude } from '../model/geometry.ts';

/** Where the camera looks. */
export interface Aim {
  /** Place in the middle of the view. */
  lon: number;
  lat: number;
  /** Pixels per Earth radius. */
  k: number;
  /** Shift of the globe in Earth radii, so that a route stands in the middle and not the center of the globe. */
  ox: number;
  oy: number;
  /** Middle of the free part of the stage in pixels. */
  cx: number;
  cy: number;
  /** Turn of the globe in radians. */
  r: number;
}
export interface Camera extends Aim {
  /** 0 is the flat map, 1 is the globe. */
  m: number;
  /** Size of the stage in pixels. */
  w: number;
  h: number;
}
export const cam: Camera = { lon: -40, lat: 25, k: 300, ox: 0, oy: 0, m: 0, r: 0, cx: 400, cy: 300, w: 800, h: 600 };

/** A place on the screen. */
export interface Spot {
  x: number;
  y: number;
  /** 1 if it faces the viewer, 0 if it's behind the globe. */
  v: number;
  /** Longitude measured from the middle of the view, in radians. */
  d: number;
}
export const spot = (): Spot => ({ x: 0, y: 0, v: 0, d: 0 });

// Equal Earth projection by Šavrič, Patterson and Jenny, 2018. Angles in radians, results in Earth radii.
const A1 = 1.340264;
const A2 = -0.081106;
const A3 = 0.000893;
const A4 = 0.003796;
const M = Math.sqrt(3) / 2;
export function equalEarthY(lat: number): number {
  const t = Math.asin(M * Math.sin(lat));
  const t2 = t * t;
  const t6 = t2 * t2 * t2;
  return t * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
}
export function equalEarthX(lon: number, lat: number): number {
  const t = Math.asin(M * Math.sin(lat));
  const t2 = t * t;
  const t6 = t2 * t2 * t2;
  return (lon * Math.cos(t)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)));
}

/**
 * From longitude and latitude in degrees and height in Earth radii to the screen.
 * It runs thousands of times for every frame, so it writes into `out` and makes no new object.
 */
export function project(lon: number, lat: number, alt: number, out: Spot): Spot {
  const dl = wrapLongitude(lon - cam.lon) * RAD;
  const la = lat * RAD;
  const la0 = cam.lat * RAD;
  const { m, k } = cam;
  let flatX = 0;
  let flatY = 0;
  let globeX = 0;
  let globeY = 0;
  let visible = 1;
  if (m < 1) {
    flatX = equalEarthX(dl, la);
    flatY = equalEarthY(la) - equalEarthY(la0) + alt * 1.15;
  }
  if (m > 0) {
    const r = 1 + alt;
    const cosLa = Math.cos(la);
    const towardsViewer = Math.sin(la0) * Math.sin(la) + Math.cos(la0) * cosLa * Math.cos(dl);
    const x = r * cosLa * Math.sin(dl);
    const y = r * (Math.cos(la0) * Math.sin(la) - Math.sin(la0) * cosLa * Math.cos(dl));
    const cosR = Math.cos(cam.r);
    const sinR = Math.sin(cam.r);
    globeX = x * cosR - y * sinR - cam.ox;
    globeY = x * sinR + y * cosR - cam.oy;
    if (towardsViewer < 0 && m > 0.5 && (globeX + cam.ox) ** 2 + (globeY + cam.oy) ** 2 < 1.0005) visible = 0;
  }
  out.x = cam.cx + k * (flatX * (1 - m) + globeX * m);
  out.y = cam.cy - k * (flatY * (1 - m) + globeY * m);
  out.v = visible;
  out.d = dl;
  return out;
}
