// Where a cable meets the coast. The map draws a landing station there.
import type { Line } from '../types.ts';
import { relief } from './earth.ts';

/** A piece of land or sea must be longer than this to count, in km. */
const SHORTEST_PIECE = 45;
/** The points of a cable where it leaves or reaches the coast. */
export function shoreOf({ pts, cum }: Pick<Line, 'pts' | 'cum'>): number[] {
  const onLand = pts.map(([lon, lat]) => relief.land(lon, lat));
  const last = pts.length - 1;
  const shore: number[] = [];
  let side = onLand[0];
  let i = 1;
  while (i <= last) {
    if (onLand[i] === side) {
      i++;
      continue;
    }
    let end = i;
    while (end <= last && onLand[end] === onLand[i]) end++;
    if (cum[Math.min(end, last)] - cum[i] > SHORTEST_PIECE) {
      shore.push(i);
      side = onLand[i];
    }
    i = end;
  }
  return shore;
}
