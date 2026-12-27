// Borders, rivers and coasts as lines, sharp at any zoom.
import { angleBetween, RAD } from '../model/geometry.ts';
import type { Lines, Point, Steps } from '../types.ts';
import type { Pen } from '../ui/canvas.ts';
import { unproject } from './camera.ts';
import { earth } from './earth.ts';
import { addLine, NO_DASH } from './lines.ts';
import { cam } from './projection.ts';

/** Borders (b), disputed borders (d), states and provinces (s), rivers (r) and coasts (c). */
type Layer = Exclude<keyof Lines, 'm'>;

interface MapLine {
  /** Points. */
  p: Point[];
  /** A circle around the line: its middle, and its radius in radians. */
  middle: Point;
  radius: number;
}

/** The lines of geo.json as points. Null until they have loaded. */
export let mapLines: Record<Layer, MapLine[]> | null = null;

/** Turns steps into points. `unit` is the number of steps in one degree. */
function unpackLine(steps: Steps, unit: number): MapLine {
  const points: Point[] = [];
  let x = 0;
  let y = 0;
  let west = 1e9;
  let east = -1e9;
  let south = 1e9;
  let north = -1e9;
  for (let i = 0; i < steps.length; i += 2) {
    x += steps[i];
    y += steps[i + 1];
    const lon = x / unit;
    const lat = y / unit;
    points.push([lon, lat]);
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  const middle: Point = [(west + east) / 2, (south + north) / 2];
  const halfWidth = ((east - west) / 2) * Math.cos(middle[1] * RAD);
  return { p: points, middle, radius: Math.hypot(halfWidth, (north - south) / 2) * RAD + 0.02 };
}

/** Prepares the lines once geo.js has loaded. Its steps are hundredths of a degree, and tenths for the coasts. */
export function unpackLines(): void {
  if (mapLines || !window.GEO) return;
  const { b, d, s, r, c } = window.GEO;
  const fine = (steps: Steps) => unpackLine(steps, 100);
  const coarse = (steps: Steps) => unpackLine(steps, 10);
  mapLines = { b: b.map(fine), d: d.map(fine), s: s.map(fine), r: r.map(fine), c: c.map(coarse) };
}

/** Goes from 0 to 1 while the visitor zooms in from the first to the second scale. */
const fadeIn = (from: number, to: number): number => Math.max(0, Math.min(1, (cam.k - from) / (to - from)));

const FAINTEST = 0.02;
const DISPUTED_DASH = [3, 4];

export function drawLand(pen: Pen): void {
  if (!mapLines) return;
  const lines = mapLines;
  const middle = unproject(cam.w / 2, cam.h / 2);
  // Angle from the middle of the view to its corner, with some room to spare.
  const reach = (Math.hypot(cam.w, cam.h) / 2 / cam.k) * (cam.m > 0.5 ? 1.25 : 1.4);
  const outOfView = (line: MapLine): boolean =>
    middle !== null && reach < 1.5 && angleBetween(middle, line.middle) > reach + line.radius;

  const drawLayer = (layer: Layer, color: string, opacity: number, width: number): void => {
    if (opacity < FAINTEST) return;
    pen.setLineDash(layer === 'd' ? DISPUTED_DASH : NO_DASH);
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.globalAlpha = opacity;
    pen.beginPath();
    for (const line of lines[layer]) if (!outOfView(line)) addLine(pen, line.p);
    pen.stroke();
  };
  // The picture of the Earth has its own coast. The lines stand in for it if there is no picture.
  drawLayer('c', '#8fd3ff', earth.ready ? 0 : 0.55, 1.2);
  drawLayer('r', '#6fbfe6', 0.5 * fadeIn(700, 1700), 1);
  drawLayer('s', '#d6e8f4', 0.2 * fadeIn(900, 2000), 1);
  drawLayer('b', '#d6e8f4', 0.16 + 0.26 * fadeIn(300, 1500), 1);
  drawLayer('d', '#d6e8f4', 0.16 + 0.3 * fadeIn(300, 1500), 1);
  pen.setLineDash(NO_DASH);
  pen.globalAlpha = 1;
}
