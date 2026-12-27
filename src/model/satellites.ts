// A simulated constellation: Starlink's first 550 km shell, 72 orbital planes of 22 satellites at 53 degrees.
// Neighboring planes are staggered by the value that keeps all satellites farthest apart: 71 km at the closest pass. The next best value gives 58 km.
// Best case: lasers may aim at any satellite in sight. Usual layout in studies: a fixed grid of four neighbors, one in front, one behind and one on each side. Travel time only.
import times from '../data/satellite-times.json' with { type: 'json' };
import type { PathPoint, Point, SatelliteRoute, SatelliteStats, Vector } from '../types.ts';
import { EARTH_RADIUS, EQUATOR_RADIUS, FLATTENING, LIGHT, RAD, vectorOf } from './geometry.ts';
import { pointOf } from './routes.ts';

/**
 * One-way times over 40 moments, worked out beforehand by tools/data/satellite-times.ts:
 * median, lowest, highest, and the median on a fixed grid of lasers.
 */
export const satelliteTimes: Record<string, number[]> = times;

const PLANES = 72;
const PER_PLANE = 22;
const COUNT = PLANES * PER_PLANE;
/** Height above the equator and distance from the center of the Earth, in km. */
const HEIGHT = 550;
const RADIUS = EQUATOR_RADIUS + HEIGHT;
const INCLINATION = 53 * RAD;
/** How far a plane is staggered against the next one, in parts of the distance between two satellites of one plane. */
const PHASE = -7;
/** A satellite must stand at least this high above the horizon of a city. */
const LOWEST_ANGLE = 25 * RAD;
/** Farthest satellite that can stand that high, in km. */
const FARTHEST_ABOVE_CITY = 1300;
/** Gravity of the Earth in km³/s², and its turn in radians per second. */
const GRAVITY = 398600.4418;
const EARTH_TURN = 7.2921159e-5;
const PERIOD = 2 * Math.PI * Math.sqrt(RADIUS ** 3 / GRAVITY);

/** Number of a satellite from its plane and its place in the plane. Behind the last plane comes the first one, staggered by PHASE. */
function numberOf(plane: number, slot: number): number {
  let p = plane;
  let s = slot;
  if (p >= PLANES) {
    p -= PLANES;
    s += PHASE;
  } else if (p < 0) {
    p += PLANES;
    s -= PHASE;
  }
  return p * PER_PLANE + (((s % PER_PLANE) + PER_PLANE) % PER_PLANE);
}

/** The four fixed neighbors of each satellite: in front, behind, and one on each side. */
const NEIGHBORS = Array.from({ length: COUNT }, (_, i) => {
  const plane = Math.floor(i / PER_PLANE);
  const slot = i % PER_PLANE;
  return [numberOf(plane, slot + 1), numberOf(plane, slot - 1), numberOf(plane + 1, slot), numberOf(plane - 1, slot)];
});

export const SATELLITES = {
  /** Number of satellites. */
  n: COUNT,
  /** Distance from the center of the Earth in km, and height in Earth radii. */
  r: RADIUS,
  up: RADIUS / EARTH_RADIUS - 1,
  /** Moment that the map shows, in seconds since the start. */
  t: 0,
  /** Positions at that moment: x, y and z of each satellite, in km. */
  xyz: new Float32Array(COUNT * 3),
};

/** Writes the positions at a moment into `out`: x, y, z in km, in a frame that turns with the Earth. */
export function moveSatellites(seconds: number, out: Float32Array = SATELLITES.xyz): Float32Array {
  const speed = (2 * Math.PI) / PERIOD;
  const spin = EARTH_TURN * seconds;
  const cosI = Math.cos(INCLINATION);
  const sinI = Math.sin(INCLINATION);
  let i = 0;
  for (let plane = 0; plane < PLANES; plane++) {
    const node = (plane / PLANES) * 2 * Math.PI - spin;
    const cosN = Math.cos(node);
    const sinN = Math.sin(node);
    for (let slot = 0; slot < PER_PLANE; slot++) {
      const angle = 2 * Math.PI * (slot / PER_PLANE + (plane * PHASE) / COUNT) + speed * seconds;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      out[i] = RADIUS * (cosN * cosA - sinN * sinA * cosI);
      out[i + 1] = RADIUS * (sinN * cosA + cosN * sinA * cosI);
      out[i + 2] = RADIUS * sinA * sinI;
      i += 3;
    }
  }
  return out;
}

const ECCENTRICITY_SQ = FLATTENING * (2 - FLATTENING);
/** A beam stays 80 km above the ground, so two satellites see each other up to about 5,000 km apart. */
const LOWEST_BEAM = EQUATOR_RADIUS + 80;
const SIGHT = 2 * Math.sqrt(RADIUS ** 2 - LOWEST_BEAM ** 2);

/** A city on the real, slightly flattened Earth: its place in km from the center, and the direction straight up. */
function ground(id: string): { place: Vector; up: Vector } {
  const [lon, lat] = pointOf(id);
  const up = vectorOf(lon, lat);
  const N = EQUATOR_RADIUS / Math.sqrt(1 - ECCENTRICITY_SQ * up[2] ** 2);
  return { place: [up[0] * N, up[1] * N, up[2] * N * (1 - ECCENTRICITY_SQ)], up };
}

/** The satellites that stand high enough above a city, with their distance. */
function inSight({ place, up }: { place: Vector; up: Vector }, xyz: Float32Array): [satellite: number, km: number][] {
  const lowest = Math.sin(LOWEST_ANGLE);
  const seen: [number, number][] = [];
  for (let i = 0; i < COUNT; i++) {
    const x = xyz[i * 3] - place[0];
    const y = xyz[i * 3 + 1] - place[1];
    const z = xyz[i * 3 + 2] - place[2];
    const distance = Math.hypot(x, y, z);
    if (distance < FARTHEST_ABOVE_CITY && (x * up[0] + y * up[1] + z * up[2]) / distance > lowest)
      seen.push([i, distance]);
  }
  return seen;
}

// A heap keeps the satellite with the smallest estimate on top.
type Entry = [estimate: number, satellite: number];
function push(heap: Entry[], entry: Entry): void {
  heap.push(entry);
  let k = heap.length - 1;
  while (k > 0) {
    const parent = (k - 1) >> 1;
    if (heap[parent][0] <= heap[k][0]) break;
    [heap[parent], heap[k]] = [heap[k], heap[parent]];
    k = parent;
  }
}
/** Takes the top entry away. The heap must not be empty. */
function pop(heap: Entry[]): Entry {
  const top = heap[0];
  const last = heap[heap.length - 1];
  heap.length--;
  if (!heap.length) return top;
  heap[0] = last;
  let k = 0;
  for (;;) {
    let child = 2 * k + 1;
    if (child >= heap.length) break;
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
    if (heap[k][0] <= heap[child][0]) break;
    [heap[k], heap[child]] = [heap[child], heap[k]];
    k = child;
  }
  return top;
}

/**
 * Shortest path in km at one moment: up, laser hops, down. Lasers aim at any satellite in sight, or keep the fixed grid of four.
 * This is the A* search: it looks first at satellites from which the rest of the way can be short.
 */
export function satelliteRoute(
  a: string,
  b: string,
  xyz: Float32Array,
  grid = false,
): { km: number; ids: number[] } | null {
  const target = ground(b);
  const [tx, ty, tz] = target.place;
  const targetRadius = Math.hypot(tx, ty, tz);
  const up = inSight(ground(a), xyz);
  const down = new Map(inSight(target, xyz));
  if (!up.length || !down.size) return null;

  /** Never more than what remains: around the Earth, not through it. */
  const atLeast = (i: number): number => {
    const x = xyz[i * 3];
    const y = xyz[i * 3 + 1];
    const z = xyz[i * 3 + 2];
    const cosine = Math.min(1, (x * tx + y * ty + z * tz) / (RADIUS * targetRadius));
    const angle = Math.acos(cosine) - 0.03 - Math.acos(LOWEST_BEAM / RADIUS);
    return Math.max(Math.hypot(x - tx, y - ty, z - tz), angle > 0 ? LOWEST_BEAM * angle + SIGHT / 2 : 0);
  };

  const distance = new Float64Array(COUNT).fill(Number.POSITIVE_INFINITY);
  const previous = new Int32Array(COUNT).fill(-1);
  const done = new Uint8Array(COUNT);
  const heap: Entry[] = [];
  let best = Number.POSITIVE_INFINITY;
  let last = -1;
  for (const [i, km] of up) {
    distance[i] = km;
    push(heap, [km + atLeast(i), i]);
  }
  const tryHop = (i: number, j: number): void => {
    const x = xyz[i * 3] - xyz[j * 3];
    const y = xyz[i * 3 + 1] - xyz[j * 3 + 1];
    const z = xyz[i * 3 + 2] - xyz[j * 3 + 2];
    const square = x * x + y * y + z * z;
    if (square > SIGHT * SIGHT) return;
    const km = distance[i] + Math.sqrt(square);
    if (km >= distance[j]) return;
    const estimate = km + atLeast(j);
    if (estimate >= best) return;
    distance[j] = km;
    previous[j] = i;
    push(heap, [estimate, j]);
  };
  while (heap.length) {
    const [estimate, i] = pop(heap);
    if (done[i]) continue;
    if (estimate >= best) break;
    done[i] = 1;
    const toCity = down.get(i);
    if (toCity !== undefined && distance[i] + toCity < best) {
      best = distance[i] + toCity;
      last = i;
    }
    if (grid) for (const j of NEIGHBORS[i]) tryHop(i, j);
    else for (let j = 0; j < COUNT; j++) if (!done[j]) tryHop(i, j);
  }
  if (last < 0) return null;
  const ids: number[] = [];
  for (let i = last; i >= 0; i = previous[i]) ids.unshift(i);
  return { km: best, ids };
}

/** Points between two beams of the drawn path. */
const BEAM_STEP = 300;
const FEWEST_POINTS = 6;

/** The best chain of satellites, or a given one, as a route to draw. */
export function satellitePath(
  a: string,
  b: string,
  xyz: Float32Array = SATELLITES.xyz,
  given?: number[] | null,
  grid = false,
): SatelliteRoute | null {
  const ids = given ?? satelliteRoute(a, b, xyz, grid)?.ids;
  if (!ids) return null;
  const start: Point = pointOf(a);
  const end: Point = pointOf(b);
  // Drawn on a round Earth, but measured on the real one: only the two cities differ.
  const onGlobe = ([lon, lat]: Point): Vector => {
    const [x, y, z] = vectorOf(lon, lat);
    return [x * EARTH_RADIUS, y * EARTH_RADIUS, z * EARTH_RADIUS];
  };
  const places = ids.map((i): Vector => [xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]]);
  const drawn = [onGlobe(start), ...places, onGlobe(end)];
  const measured = [ground(a).place, ...places, ground(b).place];
  const N = [
    [...start, 0],
    ...places.map(([x, y, z]) => [Math.atan2(y, x) / RAD, Math.asin(z / RADIUS) / RAD, SATELLITES.up, x, y, z]),
    [...end, 0],
  ];

  const P: PathPoint[] = [{ lon: start[0], lat: start[1], alt: 0, t: 0, li: 0, f: 0 }];
  let km = 0;
  for (let i = 1; i < drawn.length; i++) {
    const from = drawn[i - 1];
    const to = drawn[i];
    const [x0, y0, z0] = measured[i - 1];
    const [x1, y1, z1] = measured[i];
    const length = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const steps = Math.max(FEWEST_POINTS, Math.ceil(length / BEAM_STEP));
    for (let k = 1; k <= steps; k++) {
      const share = k / steps;
      const x = from[0] + (to[0] - from[0]) * share;
      const y = from[1] + (to[1] - from[1]) * share;
      const z = from[2] + (to[2] - from[2]) * share;
      const radius = Math.hypot(x, y, z);
      P.push({
        lon: Math.atan2(y, x) / RAD,
        lat: Math.asin(z / radius) / RAD,
        alt: radius / EARTH_RADIUS - 1,
        t: (km + length * share) / LIGHT,
        li: 0,
        f: 0,
      });
    }
    km += length;
  }
  const ms = km / LIGHT;
  const E = { m: 'sat' as const, geo: km, pts: [], cum: [] };
  const leg = { m: 'sat' as const, from: a, to: b, ms, t0: 0, t1: ms, len: km, hops: ids.length, rev: false, E };
  return { ms, len: km, ids, sats: ids.length, N, P, legs: [leg] };
}

/** The simulated times of a pair of cities. Null below 1,000 km, where satellites have no chance. */
export function satelliteStats(a: string, b: string): SatelliteStats | null {
  const times = satelliteTimes[`${a}-${b}`] ?? satelliteTimes[`${b}-${a}`];
  if (!times) return null;
  const [ms, lo, hi, grid] = times;
  return { ms, lo, hi, grid, len: ms * LIGHT };
}

const LONGEST_WAIT = 60;
const later = new Float32Array(COUNT * 3);

/** The search for the moment at which another chain of satellites becomes the quickest. It can go one second at a time. */
export interface Search {
  a: string;
  b: string;
  /** Moment of the start, and the satellites of the chain at that moment. */
  from: number;
  ids: number[];
  /** Seconds after the start that are looked at already. */
  seconds: number;
  done: boolean;
}
export const startSearch = (a: string, b: string, from: number, ids: number[]): Search => ({
  a,
  b,
  from,
  ids,
  seconds: 0,
  done: false,
});
/** Looks one second further. At most 60 seconds count. */
export function searchOn(search: Search, grid = false): void {
  if (search.done) return;
  search.seconds++;
  moveSatellites(search.from + search.seconds, later);
  const next = satelliteRoute(search.a, search.b, later, grid);
  const changed = next !== null && next.ids.join() !== search.ids.join();
  search.done = changed || search.seconds === LONGEST_WAIT;
}

/** Seconds until another chain of satellites becomes the quickest, at most 60. */
export function nextChain(a: string, b: string, from: number, ids: number[], grid = false): number {
  const search = startSearch(a, b, from, ids);
  while (!search.done) searchOn(search, grid);
  return search.seconds;
}
