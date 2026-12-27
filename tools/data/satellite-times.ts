// Works out how long a message takes through the simulated satellites, for all pairs of cities, at 40 moments.
// The page shows these times at once, because the simulation of all pairs takes minutes.
import { availableParallelism } from 'node:os';
import { parentPort, workerData } from 'node:worker_threads';
import { places } from '../../src/data/places.ts';
import { kmBetween, LIGHT } from '../../src/model/geometry.ts';
import { pointOf } from '../../src/model/routes.ts';
import { moveSatellites, SATELLITES, satelliteRoute } from '../../src/model/satellites.ts';
import { inThread } from './thread.ts';

/** satellite-times.json: median, lowest and highest time in ms, and the median on a fixed grid of lasers, for a pair such as nyc-lon. */
export type SatelliteTimes = Record<string, number[]>;
type Pair = [from: string, to: string];

/** Below this distance in km satellites have no chance, because the message has to go up 550 km and down again. */
const SHORTEST = 1000;
const MOMENTS = 40;
/** A pair needs a path at this many moments, or it gets no time. */
const FEWEST = 20;

/** Gravity of the Earth in km³/s², as in src/model/satellites.ts. */
const GRAVITY = 398600.4418;
/** Seconds that a satellite needs for one orbit. */
const ORBIT = 2 * Math.PI * Math.sqrt(SATELLITES.r ** 3 / GRAVITY);
/** Seconds between two moments. All 40 together cover about one orbit. */
const STEP = (ORBIT / MOMENTS) * 1.07;

let sky: Float32Array[] | undefined;
/** Places of all satellites at the 40 moments. */
function moments(): Float32Array[] {
  sky ??= Array.from({ length: MOMENTS }, (_, i) => moveSatellites(i * STEP, new Float32Array(SATELLITES.n * 3)));
  return sky;
}

const pairName = ([from, to]: Pair): string => `${from}-${to}`;

/** All pairs of cities that are far enough apart. */
export function farPairs(): Pair[] {
  const ids = places.map(({ id }) => id);
  return ids
    .flatMap((from, i) => ids.slice(i + 1).map((to): Pair => [from, to]))
    .filter(([from, to]) => kmBetween(pointOf(from), pointOf(to)) >= SHORTEST);
}

function median(sorted: number[]): number {
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** Times at all moments that have a path, the shortest first. */
function sortedTimes([from, to]: Pair, grid: boolean): number[] {
  return moments()
    .flatMap((xyz) => satelliteRoute(from, to, xyz, grid) ?? [])
    .map((path) => path.km / LIGHT)
    .sort((p, q) => p - q);
}

const rounded = (ms: number): number => +ms.toFixed(ms < 10 ? 2 : 1);

/** The entry of one pair in satellite-times.json, or null if there is no path most of the time. */
export function timesOf(pair: Pair): number[] | null {
  const free = sortedTimes(pair, false);
  if (free.length < FEWEST) return null;
  return [median(free), free[0], free[free.length - 1], median(sortedTimes(pair, true))].map(rounded);
}

/** Calculates all pairs, with one thread for each core of the computer. */
export async function allTimes(): Promise<SatelliteTimes> {
  const pairs = farPairs();
  const threads = availableParallelism();
  const parts = Array.from({ length: threads }, (_, part) => pairs.filter((_, i) => i % threads === part));
  const answers = await Promise.all(parts.map((part) => inThread<SatelliteTimes>('./satellite-times.ts', part)));
  const all: SatelliteTimes = Object.assign({}, ...answers);
  // In the order of the cities, however many threads there were.
  return Object.fromEntries(pairs.map(pairName).flatMap((name) => (all[name] ? [[name, all[name]]] : [])));
}

/** Pairs whose times are missing or left over. Quick, because it calculates only what is missing. It does not see wrong times. */
export function oddPairs(times: SatelliteTimes): string[] {
  const pairs = farPairs();
  const names = new Set(pairs.map(pairName));
  const missing = pairs.filter((pair) => !times[pairName(pair)] && timesOf(pair)).map(pairName);
  return [...missing, ...Object.keys(times).filter((name) => !names.has(name))];
}

if (parentPort) {
  const part: Pair[] = workerData;
  const times: SatelliteTimes = {};
  for (const pair of part) {
    const entry = timesOf(pair);
    if (entry) times[pairName(pair)] = entry;
  }
  parentPort.postMessage(times);
}
