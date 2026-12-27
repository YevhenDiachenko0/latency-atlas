// Compares the simulated satellites with the best route on the ground, for all pairs of cities more than 1,000 km apart.
import { route } from './routes.ts';
import { satelliteTimes } from './satellites.ts';

/** Lasers of the satellites: 0 aims at any satellite, 1 keeps a fixed grid. */
export type Aim = 0 | 1;

/** One-way times of a pair in ms: over satellites with free lasers and with a fixed grid, and on our best route. */
interface Rivals {
  free: number;
  grid: number;
  ground: number;
}
const PAIRS = Object.entries(satelliteTimes);
const known: Rivals[] = [];

/** Works out the next pairs. False when all are done. All at once would keep a slow phone busy for half a second. */
export function compareMore(count: number): boolean {
  for (const [pair, [free, , , grid]] of PAIRS.slice(known.length, known.length + count)) {
    const [a, b] = pair.split('-');
    known.push({ free, grid, ground: route(a, b, 'clear').ms });
  }
  return known.length < PAIRS.length;
}

export const pairCount = PAIRS.length;
/** How many pairs of cities would be faster by satellite with this extra delay. */
export function satelliteWins(delay: number, aim: Aim): number {
  compareMore(PAIRS.length);
  return known.filter(({ free, grid, ground }) => (aim ? grid : free) + delay < ground).length;
}
