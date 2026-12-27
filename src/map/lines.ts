// Lines on the map: they follow the ground, stop behind the globe and break at the edge of the flat map.
import type { PathPoint, Point } from '../types.ts';
import { type Pen, sharedSpot } from '../ui/canvas.ts';
import { cam, project } from './projection.ts';

/** Ends a dashed line. One shared list, because setLineDash() runs in every frame. */
export const NO_DASH: number[] = [];

/** True if the spot in sharedSpot and the one before it lie on opposite edges of the flat map. `before` is the `d` of that spot. */
export const crossesMapEdge = (before: number): boolean => cam.m < 1 && Math.abs(sharedSpot.d - before) > Math.PI;

/**
 * Adds a line to the path that the pen is drawing. With `lift` 1 the points of a route stand at their height, with 0 on the ground.
 * It runs for thousands of points in every frame, so all of them share the one sharedSpot.
 */
export function addLine(pen: Pen, line: readonly (Point | PathPoint)[], lift = 0): void {
  let drawing = false;
  let before = 0;
  for (const p of line) {
    if (Array.isArray(p)) project(p[0], p[1], 0, sharedSpot);
    else project(p.lon, p.lat, p.alt * lift, sharedSpot);
    if (!sharedSpot.v) {
      drawing = false;
      continue;
    }
    if (drawing && !crossesMapEdge(before)) pen.lineTo(sharedSpot.x, sharedSpot.y);
    else pen.moveTo(sharedSpot.x, sharedSpot.y);
    drawing = true;
    before = sharedSpot.d;
  }
}

/** Starts a new path with this line. The caller strokes it. */
export function trace(pen: Pen, line: readonly (Point | PathPoint)[], lift = 0): void {
  pen.beginPath();
  addLine(pen, line, lift);
}
