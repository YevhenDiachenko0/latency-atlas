// Turns the packed lines of the data files into points.
import type { Point, Steps } from '../types.ts';

/** Turns steps into points. `unit` is the number of steps in one degree: 100 for most lines, 10 for the coasts. */
export function pointsOf(steps: Steps, unit: number): Point[] {
  const points: Point[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < steps.length; i += 2) {
    x += steps[i];
    y += steps[i + 1];
    points.push([x / unit, y / unit]);
  }
  return points;
}
