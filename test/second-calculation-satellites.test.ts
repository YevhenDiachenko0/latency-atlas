// The simulated satellites, built a second time from the text. second-calculation.test.ts explains why.
import assert from 'node:assert/strict';
import test from 'node:test';
import { moveSatellites, satelliteRoute } from '../src/model/satellites.ts';
import type { Point } from '../src/types.ts';
import { cityIds, cityPairs, nameOf, pairName, pointOf, satelliteTimes } from './second-calculation/data.ts';
import { distance, LIGHT, radians } from './second-calculation/earth.ts';
import { routeOf } from './second-calculation/network.ts';
import { figure, Part } from './second-calculation/part.ts';
import { simulateOnAllCores } from './second-calculation/satellite-workers.ts';
import { COUNT, closestPass, HEIGHT, MOMENTS, ORBITS, REACH, STAGGER } from './second-calculation/satellites.ts';
import { draw, element, exported } from './second-calculation/screen.ts';
import { code, note, page } from './second-calculation/texts.ts';

/** Aims of the lasers, as places in the result of the simulation. */
const BEST_CASE = 0;
const GRID = 1;
const pairs = Object.keys(satelliteTimes);
const chains = await simulateOnAllCores({
  points: cityIds.map(pointOf),
  pairs: pairs.map((pair): [number, number] => {
    const [a, b] = pair.split('-');
    return [cityIds.indexOf(a), cityIds.indexOf(b)];
  }),
  moments: MOMENTS,
});

/** The stored name of a pair. The list has each pair only once. */
const stored = (pair: string): string => (satelliteTimes[pair] ? pair : pair.split('-').reverse().join('-'));

/** Where the result has the chain of a pair at a moment. */
const placeOf = (pair: string, aim: number, moment: number): number =>
  (moment * pairs.length + pairs.indexOf(stored(pair))) * 2 + aim;

/** The simulated times of a pair in order. Moments without a satellite above one of the two cities are left out. */
function timesOf(pair: string, aim: number): Float64Array {
  const km = MOMENTS.map((_, moment) => chains.km[placeOf(pair, aim, moment)]);
  return Float64Array.from(km.filter(Number.isFinite), (length) => length / LIGHT).sort();
}
/** The middle value, or the mean of the two in the middle. */
function median(sorted: ArrayLike<number>): number {
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** For each pair: median, lowest, highest, and the median on the fixed grid. */
const ours = new Map(
  pairs.map((pair) => {
    const free = timesOf(pair, BEST_CASE);
    return [pair, [median(free), free[0], free[free.length - 1], median(timesOf(pair, GRID))]];
  }),
);
function timeOf(pair: string, aim = BEST_CASE): number {
  const times = ours.get(stored(pair));
  assert.ok(times, `no satellite time for ${pair}`);
  return times[aim === GRID ? 3 : 0];
}

test('the stored satellite times of all pairs of cities', (t) => {
  const part = new Part();
  const far = cityPairs.filter(([a, b]) => distance(pointOf(a), pointOf(b)) >= 1000);
  const missing = far.filter(([a, b]) => !satelliteTimes[stored(`${a}-${b}`)]);
  part.none(
    'all pairs from 1,000 km are stored',
    missing.map(([a, b]) => `${nameOf(a)} to ${nameOf(b)}`),
  );
  part.compare('number of stored pairs', far.length, pairs.length, 0);
  for (const [pair, times] of ours) {
    for (const [i, what] of ['median', 'lowest', 'highest', 'median on the grid'].entries()) {
      const shown = satelliteTimes[pair][i];
      // The file keeps one decimal from 10 ms on, and two below.
      const half = shown >= 10 ? 0.05 : 0.005;
      part.compare(`${pairName(pair)}, ${what}, ms`, times[i], shown, half + 1e-6);
    }
  }
  part.finish(t);
});

test('the chains of satellites that the page draws', (t) => {
  const part = new Part();
  for (const pair of ['nyc-lon', 'lon-jnb', 'nyc-tyo', 'chi-nyc']) {
    const [a, b] = pair.split('-');
    for (let moment = 0; moment < MOMENTS.length; moment += 4) {
      const positions = moveSatellites(MOMENTS[moment], new Float32Array(COUNT * 3));
      for (const aim of [BEST_CASE, GRID]) {
        const drawn = satelliteRoute(a, b, positions, aim === GRID);
        const km = chains.km[placeOf(pair, aim, moment)];
        part.compare(`${pairName(pair)}, moment ${moment}, aim ${aim}, km`, km, drawn?.km ?? Number.NaN, 0.05);
      }
    }
  }
  part.finish(t);
});

test('what the texts say about the satellites', (t) => {
  const part = new Part();
  part.digits(page, /Laser satellites \(simulated\) ([\d.]+) ms/, timeOf('nyc-lon'));
  const slower = /London to Johannesburg takes ([\d.]+) ms instead of ([\d.]+)/;
  part.digits(page, slower, timeOf('lon-jnb', GRID), timeOf('lon-jnb'));
  part.digits(page, /simulation of ([\d,]+) satellites/, COUNT);
  part.digits(page, /We simulate ([\d,]+) satellites/, COUNT);
  part.digits(page, /the path goes up (\d+) km/, HEIGHT);
  part.about(page, /a laser can point at any satellite up to about ([\d,]+) km away/, REACH, 0.01);
  const beam = /calculates ([\d,]+) km if the beam stays 80 km above the ground/;
  part.about(note('laser-range'), beam, REACH, 0.0002);
  const isTwo = MOMENTS.every((_, moment) => chains.satellites[placeOf('nyc-lon', BEST_CASE, moment)] === 2);
  part.holds(page, /from New York to London passes two satellites in the best case/, () => isTwo);
  part.holds(
    page,
    /If each added (\d+) ms, the trip would take ([\d.]+) ms, about as long as by shortwave/,
    // Shortwave needs under 25 ms.
    (each, trip) => Math.abs(timeOf('nyc-lon') + 2 * each - trip) < 0.051 && trip <= 25 && trip > 24.5,
  );
  // Reported: 25.7 ms there and back. Four trips between ground and satellite take 1.8 to 3.6 ms each.
  const least = (25.7 - 4 * 3.6) / 2;
  const most = (25.7 - 4 * 1.8) / 2;
  const home = /(\d+) to (\d+) ms, as on a Starlink home connection in the US/;
  part.holds(page, home, (low, high) => Math.round(least) === low && Math.round(most) === high);
  part.digits(note('delay-beyond-travel'), /halved the rest: ([\d.]+) to ([\d.]+) ms/, least, most);
  const choice = note('grid-choice');
  part.digits(choice, /for ([\d,]+) pairs of cities/, pairs.length);
  const longer = /mainly north to south take (\d+)% longer .{0,80}mainly east to west (\d+)% longer/;
  part.digits(choice, longer, extraOnGrid('north'), extraOnGrid('east'));
  // The stagger between two orbits keeps all satellites farthest apart.
  const passes = Array.from({ length: ORBITS }, (_, stagger) => closestPass(stagger));
  const widest = passes.indexOf(Math.max(...passes));
  part.compare('the stagger that keeps all satellites farthest apart', widest, STAGGER + ORBITS, 0);
  // In the best case a satellite can aim at any other in sight, so no text about a detour may blame the neighbors.
  part.check(
    'no text says that satellites can aim only at their neighbors',
    !code.includes('can aim only at its neighbors'),
  );
  part.finish(t);
});

/** How much longer trips take on the grid, in percent: the median of all pairs that lie mainly in this direction. */
function extraOnGrid(way: 'north' | 'east'): number {
  const extra = pairs
    .filter((pair) => mainWay(pair) === way)
    .map((pair) => 100 * (timeOf(pair, GRID) / timeOf(pair)) - 100);
  return median(extra.sort((p, q) => p - q));
}
/** Mainly means here: at least twice as far, in km. */
function mainWay(pair: string): 'north' | 'east' | null {
  const [[lon1, lat1], [lon2, lat2]] = pair.split('-').map(pointOf) as [Point, Point];
  const north = Math.abs(lat1 - lat2);
  const turn = Math.abs(lon1 - lon2);
  const east = Math.min(turn, 360 - turn) * Math.cos(radians((lat1 + lat2) / 2));
  if (Math.max(north, east) < 2 * Math.min(north, east)) return null;
  return north > east ? 'north' : 'east';
}

/** Half of the last digit of the stored time, and half of the last digit of the lead. */
const ROUNDED_TWICE = 0.05 + 0.05 + 1e-6;

test('satellites against the best known routes', async (t) => {
  const part = new Part();
  const live = await exported('live');
  assert.ok(live && typeof live === 'object', 'src/ui/state.ts keeps the aim of the lasers');
  element('lag').value = '0';
  for (const [aim, name] of ['best case', 'fixed grid'].entries()) {
    Object.assign(live, { laserAim: aim });
    await draw('satelliteDuel');
    const wins = (delay: number) =>
      pairs.filter((pair) => asStored(timeOf(pair, aim)) + delay < routeOf(pair, 'clear').ms).length;
    const won = element('won').innerHTML.replace(/<[^>]+>/g, '');
    part.digits(won, /^([\d,]+) of ([\d,]+) city pairs/, wins(0), pairs.length);
    part.digits(won, /With 7\.5 ms of extra delay, roughly as on a Starlink home connection, it’s ([\d,]+)/, wins(7.5));
    const rows = element('duel').innerHTML.matchAll(/data-p="([a-z]+-[a-z]+)".*?class="ld">([^<]+)</g);
    for (const [, pair, words] of rows) {
      const lead = routeOf(pair, 'clear').ms - timeOf(pair, aim);
      part.compare(`${name}, ${pairName(pair)}, lead in ms`, lead, leadIn(words), ROUNDED_TWICE);
    }
  }
  part.finish(t);
});

const asStored = (ms: number): number => Number(ms.toFixed(ms >= 10 ? 1 : 2));
/** 'about 41.7 ms faster' or '180 µs slower' in ms. */
function leadIn(words: string): number {
  const [, shown, unit, way] = /([\d.,]+) (ms|µs) (faster|slower)/.exec(words) ?? [];
  return (figure(shown ?? '') / (unit === 'µs' ? 1000 : 1)) * (way === 'slower' ? -1 : 1);
}
