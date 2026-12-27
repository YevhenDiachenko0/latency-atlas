// The simulated satellites, built again from the text of the page: where they are, and the shortest chains through them.
// Positions are x, y, z in km in a frame that turns with the Earth, one satellite after the other.
import type { Point } from '../../src/types.ts';
import { direction, EQUATOR, FLATTENING, radians } from './earth.ts';

export const ORBITS = 72;
export const PER_ORBIT = 22;
export const COUNT = ORBITS * PER_ORBIT;
/** Angle to the equator in degrees, and height above the equator in km. */
export const TILT = 53;
export const HEIGHT = 550;
/** Each orbit runs 7/1584 of a turn behind its neighbor. This value keeps all satellites farthest apart. */
export const STAGGER = -7;
/** A dish looks at least so many degrees above the horizon. A laser beam stays so many km above the ground. */
const LOWEST = 25;
const CLEAR = 80;

const RADIUS = EQUATOR + HEIGHT;
/** Longest laser beam in km. */
export const REACH = 2 * Math.sqrt(RADIUS ** 2 - (EQUATOR + CLEAR) ** 2);
/** Gravity of the Earth in km³/s² and its turn in radians a second. */
const GRAVITY = 398600.4418;
const SPIN = 7.2921159e-5;
/** Kepler: seconds for one orbit. */
const PERIOD = 2 * Math.PI * Math.sqrt(RADIUS ** 3 / GRAVITY);

/**
 * The 40 moments in seconds after the start. The text only says "40 moments during about one orbit".
 * With this start and this spacing all stored values come out to the last digit.
 */
export const MOMENTS = Array.from({ length: 40 }, (_, i) => (i * 1.07 * PERIOD) / 40);

/** Where the satellites are. At the start the first one stands over the equator at 0 degrees east. The text leaves this open. */
export function positionsAt(seconds: number): Float64Array {
  const cosTilt = Math.cos(radians(TILT));
  const sinTilt = Math.sin(radians(TILT));
  const positions = new Float64Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const orbit = Math.floor(i / PER_ORBIT);
    const node = (2 * Math.PI * orbit) / ORBITS - SPIN * seconds;
    const turns = (i % PER_ORBIT) / PER_ORBIT + (orbit * STAGGER) / COUNT + seconds / PERIOD;
    const x = RADIUS * Math.cos(2 * Math.PI * turns);
    const y = RADIUS * Math.sin(2 * Math.PI * turns);
    positions[i * 3] = Math.cos(node) * x - Math.sin(node) * y * cosTilt;
    positions[i * 3 + 1] = Math.sin(node) * x + Math.cos(node) * y * cosTilt;
    positions[i * 3 + 2] = y * sinTilt;
  }
  return positions;
}

/** Closest pass of any two satellites in km: closed form for circular orbits of one size (Speckman, Lang and Boyce, 1990). */
export function closestPass(stagger: number): number {
  const tilt = radians(TILT);
  let best = Number.POSITIVE_INFINITY;
  for (let orbit = 0; orbit < ORBITS; orbit++) {
    const turn = (2 * Math.PI * orbit) / ORBITS;
    const cosBetween = Math.cos(tilt) ** 2 + Math.sin(tilt) ** 2 * Math.cos(turn);
    const shift = 2 * Math.atan2(-Math.cos(tilt) * Math.sin(turn / 2), Math.cos(turn / 2));
    for (let place = orbit ? 0 : 1; place < PER_ORBIT; place++) {
      const phase = 2 * Math.PI * (place / PER_ORBIT + (orbit * stagger) / COUNT) - shift;
      best = Math.min(best, 2 * RADIUS * Math.abs(Math.sin(phase / 2)) * Math.sqrt((1 + cosBetween) / 2));
    }
  }
  return best;
}

// ---------- laser beams

/** The beams of satellite i stand from first[i] to first[i + 1], each with the satellite at its other end and its length. */
interface Beams {
  first: Int32Array;
  to: Int16Array;
  km: Float64Array;
}
const roomForBeams = (each: number): Beams => ({
  first: new Int32Array(COUNT + 1),
  to: new Int16Array(COUNT * each),
  km: new Float64Array(COUNT * each),
});
// The same memory serves for all moments. No satellite has 400 others in reach.
const free = roomForBeams(400);
const grid = roomForBeams(4);

/** Best case: a laser can point at any satellite in reach. */
function freeBeams(positions: Float64Array): Beams {
  let n = 0;
  for (let i = 0; i < COUNT; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    for (let j = 0; j < COUNT; j++) {
      const dx = positions[j * 3] - x;
      const dy = positions[j * 3 + 1] - y;
      const dz = positions[j * 3 + 2] - z;
      const square = dx * dx + dy * dy + dz * dz;
      if (square > REACH * REACH || i === j) continue;
      free.to[n] = j;
      free.km[n] = Math.sqrt(square);
      n++;
    }
    free.first[i + 1] = n;
  }
  if (n > free.to.length) throw new Error('There are more laser beams than expected');
  return free;
}

/** The satellite at this place of this orbit. After a full turn around the equator the stagger adds up. */
function numberOf(orbit: number, place: number): number {
  const turns = Math.floor(orbit / ORBITS);
  const shifted = (place + turns * STAGGER) % PER_ORBIT;
  return (orbit - turns * ORBITS) * PER_ORBIT + ((shifted + PER_ORBIT) % PER_ORBIT);
}

/** Fixed grid: four neighbors, one in front, one behind and one on each side. */
function gridBeams(positions: Float64Array): Beams {
  let n = 0;
  for (let i = 0; i < COUNT; i++) {
    const orbit = Math.floor(i / PER_ORBIT);
    const place = i % PER_ORBIT;
    const inOrbit = [numberOf(orbit, place + 1), numberOf(orbit, place - 1)];
    for (const j of [...inOrbit, numberOf(orbit + 1, place), numberOf(orbit - 1, place)]) {
      const dx = positions[j * 3] - positions[i * 3];
      const dy = positions[j * 3 + 1] - positions[i * 3 + 1];
      const dz = positions[j * 3 + 2] - positions[i * 3 + 2];
      grid.to[n] = j;
      grid.km[n] = Math.hypot(dx, dy, dz);
      n++;
    }
    grid.first[i + 1] = n;
  }
  return grid;
}

/** The satellites that a dish at this place can use, and their distance. */
interface View {
  satellites: number[];
  km: number[];
}
function viewFrom(point: Point, positions: Float64Array): View {
  const up = direction(point);
  // Sea level on the ellipsoid.
  const n = EQUATOR / Math.sqrt(1 - FLATTENING * (2 - FLATTENING) * up[2] ** 2);
  const here = [n * up[0], n * up[1], n * (1 - FLATTENING) ** 2 * up[2]];
  const lowest = Math.sin(radians(LOWEST));
  const view: View = { satellites: [], km: [] };
  for (let i = 0; i < COUNT; i++) {
    const x = positions[i * 3] - here[0];
    const y = positions[i * 3 + 1] - here[1];
    const z = positions[i * 3 + 2] - here[2];
    const km = Math.sqrt(x * x + y * y + z * z);
    if (x * up[0] + y * up[1] + z * up[2] < lowest * km) continue;
    view.satellites.push(i);
    view.km.push(km);
  }
  return view;
}

// ---------- the shortest chains

/**
 * No two satellites come closer than this. If two ways differ by less in length, a beam from the end of one cannot
 * shorten the other. So the search takes all satellites whose way ends in the same slice together, in any order.
 */
const SLICE = Math.floor(closestPass(STAGGER));
/** No way is longer than twice around the Earth. */
const SLICES = Math.ceil(80000 / SLICE);

// The slices are lists of entries: the last entry of each slice, and for each entry its satellite and the entry before it.
const lastEntry = new Int32Array(SLICES);
const satelliteOf = new Int16Array(COUNT * 40);
const entryBefore = new Int32Array(COUNT * 40);
let entries = 0;

// For each satellite the shortest way from the city, how many satellites it passes, and 1 if it cannot get shorter.
const way = new Float64Array(COUNT);
const passed = new Uint8Array(COUNT);
const done = new Uint8Array(COUNT);

function reach(satellite: number, km: number, satellites: number): void {
  const slice = Math.floor(km / SLICE);
  way[satellite] = km;
  passed[satellite] = satellites;
  satelliteOf[entries] = satellite;
  entryBefore[entries] = lastEntry[slice];
  lastEntry[slice] = entries;
  entries++;
}

/** Follows all beams from the satellites whose way ends in this slice. */
function follow({ first, to, km }: Beams, slice: number): void {
  for (let entry = lastEntry[slice]; entry >= 0; entry = entryBefore[entry]) {
    const satellite = satelliteOf[entry];
    if (done[satellite]) continue;
    done[satellite] = 1;
    const soFar = way[satellite];
    const end = first[satellite + 1];
    for (let beam = first[satellite]; beam < end; beam++) {
      const longer = soFar + km[beam];
      if (longer < way[to[beam]]) reach(to[beam], longer, passed[satellite] + 1);
    }
  }
}

/** The satellite with the shortest way down to a city: its place in the view, or -1 if none is reached. */
function lastSatellite({ satellites, km }: View): number {
  let best = -1;
  let shortest = Number.POSITIVE_INFINITY;
  for (let k = 0; k < satellites.length; k++) {
    const whole = way[satellites[k]] + km[k];
    if (whole >= shortest) continue;
    shortest = whole;
    best = k;
  }
  return best;
}
function wholeWay(view: View): number {
  const k = lastSatellite(view);
  return k < 0 ? Number.POSITIVE_INFINITY : way[view.satellites[k]] + view.km[k];
}

/** Dijkstra's algorithm: from one city up to all satellites in view, then from satellite to satellite, up to all goals. */
function search(from: View, beams: Beams, goals: View[]): void {
  entries = 0;
  lastEntry.fill(-1);
  way.fill(Number.POSITIVE_INFINITY);
  done.fill(0);
  for (const [k, satellite] of from.satellites.entries()) reach(satellite, from.km[k], 1);
  for (let slice = 0; slice < SLICES; slice++) {
    follow(beams, slice);
    // From time to time: does every goal have a way that no longer way can beat?
    if (slice % 20 === 0 && goals.every((goal) => wholeWay(goal) <= slice * SLICE)) break;
  }
  if (entries > satelliteOf.length) throw new Error('The search needs more room for its entries');
}

/** What the simulation needs: cities, pairs of their numbers in that list, and moments. */
export interface Job {
  points: Point[];
  pairs: [number, number][];
  moments: number[];
}
/**
 * For each moment and each pair two values, first with free aim and then on the grid: the length of the shortest chain
 * in km, and its number of satellites. Without a satellite above one of the cities the length is infinite.
 */
export interface Chains {
  km: Float64Array;
  satellites: Uint8Array;
}

export function simulate({ points, pairs, moments }: Job): Chains {
  const values = moments.length * pairs.length * 2;
  const chains: Chains = { km: new Float64Array(values), satellites: new Uint8Array(values) };
  const goals = points.map((_, city) => pairs.flatMap(([a, b], pair) => (a === city ? [{ pair, b }] : [])));
  for (const [moment, seconds] of moments.entries()) {
    const positions = positionsAt(seconds);
    const views = points.map((point) => viewFrom(point, positions));
    const goalViews = goals.map((list) => list.map(({ b }) => views[b]));
    for (const [aim, beams] of [freeBeams(positions), gridBeams(positions)].entries()) {
      for (const [city, view] of views.entries()) {
        search(view, beams, goalViews[city]);
        for (const { pair, b } of goals[city]) {
          const place = (moment * pairs.length + pair) * 2 + aim;
          const k = lastSatellite(views[b]);
          chains.km[place] = wholeWay(views[b]);
          chains.satellites[place] = k < 0 ? 0 : passed[views[b].satellites[k]];
        }
      }
    }
  }
  return chains;
}
