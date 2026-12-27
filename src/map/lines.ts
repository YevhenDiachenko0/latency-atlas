// Lines on the map: they follow the ground, stop behind the globe and break at the edge of the flat map.
import { type Pen, sharedSpot } from '../ui/canvas.ts';
import { cam } from './projection.ts';
import { type MapLine, outOfSight, place, trackOf } from './tracks.ts';

/** Dashes for everything that exists only in theory: light, simulated satellites, links that nobody is known to run. What is built has a solid line. */
export const IN_THEORY: number[] = [4, 6];
/** Ends a dashed line. One shared list, because setLineDash() runs in every frame. */
export const NO_DASH: number[] = [];

/** True if the spot in sharedSpot and the one before it lie on opposite edges of the flat map. `before` is the `d` of that spot. */
export const crossesMapEdge = (before: number): boolean => cam.m < 1 && Math.abs(sharedSpot.d - before) > Math.PI;

/**
 * Adds a line to the path that the pen is drawing. With `lift` 1 the points of a route stand at their height, with 0 on the ground.
 * `count` is the number of points to draw, if it isn't the whole line.
 */
export function addLine(pen: Pen, line: MapLine, lift = 0, count = line.length): void {
  const track = trackOf(line);
  if (lift === 0 && outOfSight(track)) return;
  const { x, y, v, d } = place(track, lift, count);
  const hasEdge = cam.m < 1;
  let drawing = false;
  for (let i = 0; i < count; i++) {
    if (v[i] === 0) {
      drawing = false;
      continue;
    }
    if (drawing && !(hasEdge && Math.abs(d[i] - d[i - 1]) > Math.PI)) pen.lineTo(x[i], y[i]);
    else pen.moveTo(x[i], y[i]);
    drawing = true;
  }
}

/** Starts a new path with this line. The caller strokes it. */
export function trace(pen: Pen, line: MapLine, lift = 0, count = line.length): void {
  pen.beginPath();
  addLine(pen, line, lift, count);
}
