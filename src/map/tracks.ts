// Whole lines on the map. Links, borders and routes lie still on the Earth, so the sines and cosines of their points are worked out once.
// For each frame only the camera turns: three products for a point instead of ten sines.
import { RAD, wrapLongitude } from '../model/geometry.ts';
import type { PathPoint, Point } from '../types.ts';
import { cam, cameraDirections, equalEarthX, equalEarthY, FLAT_LIFT, HIDDEN_BELOW } from './projection.ts';

/** Points on the ground, or points of a route with their heights. */
export type MapLine = readonly (Point | PathPoint)[];

/** A line, ready for the camera. */
export interface Track {
  /** Number of points. */
  count: number;
  /** Each point on a globe of radius 1: x, y and z, one point after the other. */
  xyz: Float64Array;
  /** Height of each point in Earth radii. */
  alt: Float64Array;
  /** Longitude, from -180 to 180, and latitude of each point in degrees. */
  lon: Float64Array;
  lat: Float64Array;
  /** A circle around the line. */
  circle: Circle;
  /** The line on the flat map. Null until the flat map is on the screen. */
  flat: FlatTrack | null;
}

/** What the flat map needs beside the longitudes. */
interface FlatTrack {
  /** The points have moved since this was worked out. */
  old: boolean;
  /** Width of one radian of longitude at each point, and the height of the point, both in Earth radii. */
  width: Float64Array;
  y: Float64Array;
  /** The edges of the line: longitudes in degrees, smallest and largest width, lowest and highest point. */
  west: number;
  east: number;
  narrowest: number;
  widest: number;
  bottom: number;
  top: number;
}

/** A circle on a globe of radius 1. */
interface Circle {
  x: number;
  y: number;
  z: number;
  /** Distance from its middle to the farthest point, straight through the Earth. */
  reach: number;
  /** The same as the sine of an angle, or 2 if the circle is larger than half of the globe. */
  sine: number;
}

// ---------- making tracks

function circleAround(xyz: Float64Array): Circle {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < xyz.length; i += 3) {
    x += xyz[i];
    y += xyz[i + 1];
    z += xyz[i + 2];
  }
  const length = Math.hypot(x, y, z) || 1;
  x /= length;
  y /= length;
  z /= length;
  let square = 0;
  for (let i = 0; i < xyz.length; i += 3) {
    square = Math.max(square, (xyz[i] - x) ** 2 + (xyz[i + 1] - y) ** 2 + (xyz[i + 2] - z) ** 2);
  }
  const reach = Math.sqrt(square);
  const angle = 2 * Math.asin(Math.min(1, reach / 2));
  return { x, y, z, reach, sine: angle < Math.PI / 2 ? Math.sin(angle) : 2 };
}

function emptyTrack(count: number): Track {
  return {
    count,
    xyz: new Float64Array(count * 3),
    alt: new Float64Array(count),
    lon: new Float64Array(count),
    lat: new Float64Array(count),
    circle: { x: 0, y: 0, z: 0, reach: 2, sine: 2 },
    flat: null,
  };
}

function makeTrack(line: MapLine): Track {
  const track = emptyTrack(line.length);
  const { xyz, alt, lon, lat } = track;
  for (let i = 0; i < line.length; i++) {
    const p = line[i];
    const onGround = Array.isArray(p);
    lon[i] = wrapLongitude(onGround ? p[0] : p.lon);
    lat[i] = onGround ? p[1] : p.lat;
    alt[i] = onGround ? 0 : p.alt;
    const cosLat = Math.cos(lat[i] * RAD);
    xyz[i * 3] = cosLat * Math.cos(lon[i] * RAD);
    xyz[i * 3 + 1] = cosLat * Math.sin(lon[i] * RAD);
    xyz[i * 3 + 2] = Math.sin(lat[i] * RAD);
  }
  track.circle = circleAround(xyz);
  return track;
}

/** A track for many single points that move together at one height, such as satellites. */
export function swarm(count: number, height: number): Track {
  const track = emptyTrack(count);
  track.alt.fill(height);
  return track;
}

/** Moves the points of a swarm. `places` has x, y and z of each point, all at the distance `radius` from the center of the Earth. */
export function moveSwarm({ count, xyz, lon, lat, flat }: Track, places: Float32Array, radius: number): void {
  for (let i = 0; i < xyz.length; i++) xyz[i] = places[i] / radius;
  for (let i = 0; i < count; i++) {
    lon[i] = Math.atan2(xyz[i * 3 + 1], xyz[i * 3]) / RAD;
    lat[i] = Math.asin(xyz[i * 3 + 2]) / RAD;
  }
  if (flat) flat.old = true;
}

const tracks = new WeakMap<MapLine, Track>();
/** The track of a line. It's made when the line is drawn for the first time, and the line must not change after that. */
export function trackOf(line: MapLine): Track {
  let track = tracks.get(line);
  if (!track) {
    track = makeTrack(line);
    tracks.set(line, track);
  }
  return track;
}

function flatOf(track: Track): FlatTrack {
  const { count, lon, lat } = track;
  track.flat ??= {
    old: true,
    width: new Float64Array(count),
    y: new Float64Array(count),
    west: 180,
    east: -180,
    narrowest: 9,
    widest: 0,
    bottom: 9,
    top: -9,
  };
  const { flat } = track;
  if (!flat.old) return flat;
  flat.old = false;
  for (let i = 0; i < count; i++) {
    const width = equalEarthX(1, lat[i] * RAD);
    const y = equalEarthY(lat[i] * RAD);
    flat.width[i] = width;
    flat.y[i] = y;
    flat.west = Math.min(flat.west, lon[i]);
    flat.east = Math.max(flat.east, lon[i]);
    flat.narrowest = Math.min(flat.narrowest, width);
    flat.widest = Math.max(flat.widest, width);
    flat.bottom = Math.min(flat.bottom, y);
    flat.top = Math.max(flat.top, y);
  }
  return flat;
}

// ---------- which tracks are out of sight

/** Lines are up to this many pixels wide on each side, so a line just outside the screen may still show. */
const MARGIN = 12;
const beside = (left: number, right: number, top: number, bottom: number): boolean =>
  right < -MARGIN || left > cam.w + MARGIN || bottom < -MARGIN || top > cam.h + MARGIN;

/** True if no part of a line on the ground can be on the screen. It only looks at the edges of the line, so it says false when it isn't sure. */
export function outOfSight(track: Track): boolean {
  if (cam.m === 1) return outOfSightOnGlobe(track.circle);
  return cam.m === 0 && outOfSightOnMap(flatOf(track));
}

function outOfSightOnGlobe({ x, y, z, reach, sine }: Circle): boolean {
  const view = cameraDirections();
  // The whole circle is on the far side.
  if (x * view.frontX + y * view.frontY + z * view.frontZ < -sine) return true;
  const middleX = cam.cx + cam.k * (x * view.rightX + y * view.rightY + z * view.rightZ - cam.ox);
  const middleY = cam.cy - cam.k * (x * view.upX + y * view.upY + z * view.upZ - cam.oy);
  // Seen from far away nothing looks larger than it is.
  const radius = cam.k * reach;
  return beside(middleX - radius, middleX + radius, middleY - radius, middleY + radius);
}

function outOfSightOnMap({ west, east, narrowest, widest, bottom, top }: FlatTrack): boolean {
  const { flatY } = cameraDirections();
  const half = (east - west) / 2;
  const middle = wrapLongitude((west + east) / 2 - cam.lon);
  const left = (middle - half) * RAD;
  const right = (middle + half) * RAD;
  // A line over the edge of the flat map stands on both sides of it.
  if (left < -Math.PI || right > Math.PI) return false;
  return beside(
    cam.cx + cam.k * Math.min(left * narrowest, left * widest),
    cam.cx + cam.k * Math.max(right * narrowest, right * widest),
    cam.cy - cam.k * (top - flatY),
    cam.cy - cam.k * (bottom - flatY),
  );
}

// ---------- from a track to the screen

/** The points of the last track on the screen. All tracks share these lists, so read them before the next call of place(). */
interface Placed {
  /** Pixels. */
  x: Float64Array;
  y: Float64Array;
  /** 1 if the point faces the viewer, 0 if it's behind the globe. */
  v: Uint8Array;
  /** Longitude measured from the middle of the view, in radians. Only the flat map needs it. */
  d: Float64Array;
}
const roomFor = (points: number): Placed => ({
  x: new Float64Array(points),
  y: new Float64Array(points),
  v: new Uint8Array(points),
  d: new Float64Array(points),
});
let placed = roomFor(4096);

/**
 * Works out where the first `count` points of a track are on the screen, exactly as project() does for one point.
 * With `lift` 1 they stand at their height, with 0 on the ground.
 */
export function place(track: Track, lift: number, count = track.count): Readonly<Placed> {
  if (count > placed.x.length) placed = roomFor(count * 2);
  if (cam.m === 1) placeOnGlobe(track, lift, count);
  else placeBetween(track, lift, count);
  return placed;
}

function placeOnGlobe({ xyz, alt }: Track, lift: number, count: number): void {
  const { rightX, rightY, rightZ, upX, upY, upZ, frontX, frontY, frontZ } = cameraDirections();
  const { x: placedX, y: placedY, v } = placed;
  const { k } = cam;
  const middleX = cam.cx - k * cam.ox;
  const middleY = cam.cy + k * cam.oy;
  for (let i = 0; i < count; i++) {
    const x = xyz[i * 3];
    const y = xyz[i * 3 + 1];
    const z = xyz[i * 3 + 2];
    const r = 1 + alt[i] * lift;
    const right = r * (x * rightX + y * rightY + z * rightZ);
    const up = r * (x * upX + y * upY + z * upZ);
    placedX[i] = middleX + k * right;
    placedY[i] = middleY - k * up;
    v[i] = x * frontX + y * frontY + z * frontZ < 0 && right * right + up * up < HIDDEN_BELOW ? 0 : 1;
  }
}

/** The flat map, and the moments in which it bends into the globe or back. */
function placeBetween(track: Track, lift: number, count: number): void {
  const { k, m } = cam;
  const { alt, lon } = track;
  const { width, y: flatY } = flatOf(track);
  const { flatY: middleY } = cameraDirections();
  if (m > 0) placeOnGlobe(track, lift, count);
  const { x, y, v, d } = placed;
  const middle = wrapLongitude(cam.lon);
  for (let i = 0; i < count; i++) {
    let degrees = lon[i] - middle;
    if (degrees >= 180) degrees -= 360;
    else if (degrees < -180) degrees += 360;
    const fromMiddle = degrees * RAD;
    const right = cam.cx + k * width[i] * fromMiddle;
    const down = cam.cy - k * (flatY[i] - middleY + alt[i] * lift * FLAT_LIFT);
    d[i] = fromMiddle;
    x[i] = m > 0 ? right * (1 - m) + x[i] * m : right;
    y[i] = m > 0 ? down * (1 - m) + y[i] * m : down;
    if (m <= 0.5) v[i] = 1;
  }
}
