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
export const cam: Camera = { lon: -40, lat: 25, k: 300, ox: 0, oy: 0, m: 0, r: 0, cx: 400, cy: 300, w: 0, h: 0 };

/**
 * The place in the middle of src/still.webp, which shows the globe from edge to edge, and the moment of its sunlight.
 * On December 27, 2026, at 10:30 UTC New York is dark with its city lights, and the sun shines on Africa. After a change, record it again.
 */
export const STILL = { lon: -42, lat: 26, time: Date.UTC(2026, 11, 27, 10, 30) };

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

/** Three directions of the camera as x, y and z on the Earth: to the right of the screen, up the screen, and towards the viewer. */
interface Directions {
  rightX: number;
  rightY: number;
  rightZ: number;
  upX: number;
  upY: number;
  upZ: number;
  frontX: number;
  frontY: number;
  frontZ: number;
  /** Height of the middle of the view on the flat map. */
  flatY: number;
}
const directions: Directions & { lon: number; lat: number; r: number } = {
  lon: Number.NaN,
  lat: Number.NaN,
  r: Number.NaN,
  rightX: 0,
  rightY: 0,
  rightZ: 0,
  upX: 0,
  upY: 0,
  upZ: 0,
  frontX: 0,
  frontY: 0,
  frontZ: 0,
  flatY: 0,
};

/** The directions for the camera as it stands. They change only when it turns, so all points of a frame share them. */
export function cameraDirections(): Readonly<Directions> {
  const now = directions;
  if (now.lon === cam.lon && now.lat === cam.lat && now.r === cam.r) return now;
  now.lon = cam.lon;
  now.lat = cam.lat;
  now.r = cam.r;
  const sinLon = Math.sin(cam.lon * RAD);
  const cosLon = Math.cos(cam.lon * RAD);
  const sinLat = Math.sin(cam.lat * RAD);
  const cosLat = Math.cos(cam.lat * RAD);
  const sinR = Math.sin(cam.r);
  const cosR = Math.cos(cam.r);
  // East is (-sinLon, cosLon, 0) and north is (-sinLat * cosLon, -sinLat * sinLon, cosLat). The turn r mixes them.
  now.rightX = -sinLon * cosR + sinLat * cosLon * sinR;
  now.rightY = cosLon * cosR + sinLat * sinLon * sinR;
  now.rightZ = -cosLat * sinR;
  now.upX = -sinLon * sinR - sinLat * cosLon * cosR;
  now.upY = cosLon * sinR - sinLat * sinLon * cosR;
  now.upZ = cosLat * cosR;
  now.frontX = cosLat * cosLon;
  now.frontY = cosLat * sinLon;
  now.frontZ = sinLat;
  now.flatY = equalEarthY(cam.lat * RAD);
  return now;
}

/** The flat map shows heights this much larger. */
export const FLAT_LIFT = 1.15;
/** A point behind the globe is hidden if it lies closer to the middle than this, squared and in Earth radii. */
export const HIDDEN_BELOW = 1.0005;

/**
 * From longitude and latitude in degrees and height in Earth radii to the screen.
 * It writes into `out` and makes no new object, because it runs hundreds of times for every frame. Whole lines go through tracks.ts, which is faster.
 */
export function project(lon: number, lat: number, alt: number, out: Spot): Spot {
  const view = cameraDirections();
  const dl = wrapLongitude(lon - cam.lon) * RAD;
  const la = lat * RAD;
  const { m, k } = cam;
  let flatX = 0;
  let flatY = 0;
  let globeX = 0;
  let globeY = 0;
  let visible = 1;
  if (m < 1) {
    flatX = equalEarthX(dl, la);
    flatY = equalEarthY(la) - view.flatY + alt * FLAT_LIFT;
  }
  if (m > 0) {
    const r = 1 + alt;
    const cosLa = Math.cos(la);
    const x = cosLa * Math.cos(lon * RAD);
    const y = cosLa * Math.sin(lon * RAD);
    const z = Math.sin(la);
    const right = r * (x * view.rightX + y * view.rightY + z * view.rightZ);
    const up = r * (x * view.upX + y * view.upY + z * view.upZ);
    const towardsViewer = x * view.frontX + y * view.frontY + z * view.frontZ;
    globeX = right - cam.ox;
    globeY = up - cam.oy;
    if (towardsViewer < 0 && m > 0.5 && right * right + up * up < HIDDEN_BELOW) visible = 0;
  }
  out.x = cam.cx + k * (flatX * (1 - m) + globeX * m);
  out.y = cam.cy - k * (flatY * (1 - m) + globeY * m);
  out.v = visible;
  out.d = dl;
  return out;
}
