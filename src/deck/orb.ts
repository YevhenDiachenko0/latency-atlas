// The small globe of the section on satellites: messages from London to Johannesburg over lasers and through the cable.
// It has its own simple projection, because it needs none of the camera of the map.
import coasts from '../data/coast.json' with { type: 'json' };
import { pointsOf } from '../map/coast.ts';
import { RAD } from '../model/geometry.ts';
import { positionAt, route } from '../model/routes.ts';
import { moveSatellites, nextChain, SATELLITES, satellitePath, satelliteStats } from '../model/satellites.ts';
import type { PathPoint, Point, Route, SatelliteRoute } from '../types.ts';
import { $, calm, penOf } from '../ui/dom.ts';
import { extraDelay, laserAim } from './space.ts';
import { isPaused } from './still.ts';

const FROM = 'lon';
const TO = 'jnb';
const CABLE = '#0a5c93';
const LASER = '#4b2bb8';
const LASER_BEHIND = 'rgba(75,43,184,.28)';
const GLOBE = '#b5a3f5';
const COAST = 'rgba(29,17,69,.62)';

const coastLines = coasts.map((steps) => pointsOf(steps, 10));

const canvas = $('orb', HTMLCanvasElement);
const pen = penOf(canvas);

// ---------- the globe on the canvas

/** Width and height of the canvas in pixels of the page. */
let size = 0;
/** Radius of the globe as a share of the width. */
const RADIUS = 0.43;
const FULL_CIRCLE = 2 * Math.PI;
/** Place in the middle of the view: 17 degrees east, 13 degrees north. */
const MIDDLE_LON = 17;
const SIN_MIDDLE = Math.sin(13 * RAD);
const COS_MIDDLE = Math.cos(13 * RAD);

/** The last place that toCanvas() worked out. One object for all, so that drawing makes no new ones. z is below 0 on the far side. */
const spot = { x: 0, y: 0, z: 0 };
/** From degrees, and height in Earth radii, to the canvas. */
function toCanvas(lon: number, lat: number, alt: number): void {
  const x = (lon - MIDDLE_LON) * RAD;
  const y = lat * RAD;
  const r = (1 + alt) * size * RADIUS;
  spot.x = size / 2 + r * Math.cos(y) * Math.sin(x);
  spot.y = size / 2 - r * (COS_MIDDLE * Math.sin(y) - SIN_MIDDLE * Math.cos(y) * Math.cos(x));
  spot.z = SIN_MIDDLE * Math.sin(y) + COS_MIDDLE * Math.cos(y) * Math.cos(x);
}

/** The line is on the near side of the globe, so the next point continues it. */
let penDown = false;
function lineTo(lon: number, lat: number, alt: number): void {
  toCanvas(lon, lat, alt);
  if (spot.z < 0) {
    penDown = false;
    return;
  }
  if (penDown) pen.lineTo(spot.x, spot.y);
  else pen.moveTo(spot.x, spot.y);
  penDown = true;
}
function stroke(color: string, width: number): void {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.stroke();
}
function drawCoast(points: Point[]): void {
  pen.beginPath();
  penDown = false;
  for (const p of points) lineTo(p[0], p[1], 0);
  stroke(COAST, 1);
}
function drawPath(points: PathPoint[], color: string, width: number): void {
  pen.beginPath();
  penDown = false;
  for (const p of points) lineTo(p.lon, p.lat, p.alt);
  stroke(color, width);
}
function disk(x: number, y: number, radius: number, color: string): void {
  pen.fillStyle = color;
  pen.beginPath();
  pen.arc(x, y, radius, 0, FULL_CIRCLE);
  pen.fill();
}
/** The message on its way. Before the start it waits at the first city, and after the arrival it stays at the second one. */
function drawMessage(r: Route, time: number, color: string): void {
  const p = positionAt(r, Math.max(0, Math.min(r.ms, time)));
  toCanvas(p.lon, p.lat, p.alt);
  disk(spot.x, spot.y, 8, color);
  disk(spot.x, spot.y, 4, '#fff');
}
/** All satellites behind the globe, or all in front of it. */
function drawSatellites(behind: boolean): void {
  pen.fillStyle = behind ? LASER_BEHIND : LASER;
  for (let i = 0; i < SATELLITES.n; i++) {
    const x = xyz[i * 3];
    const y = xyz[i * 3 + 1];
    const z = xyz[i * 3 + 2];
    toCanvas(Math.atan2(y, x) / RAD, Math.asin(z / SATELLITES.r) / RAD, SATELLITES.up);
    if (spot.z < 0 === behind) pen.fillRect(spot.x - 1.2, spot.y - 1.2, 2.4, 2.4);
  }
}

// ---------- the sky: it stands still during a flight, then it runs ahead until another chain of satellites is the quickest

/** Length of a flight and of the change to the next chain, in ms on the screen. */
const FLIGHT = 5200;
const CHANGE = 2600;
/** The satellites move during this share of the change. Then the new chain stands still for a moment. */
const MOVING = 0.7;

/** Moment of the simulation in seconds, and the positions of the satellites at that moment. */
let moment = 1200;
const xyz = new Float32Array(SATELLITES.n * 3);
let chain: SatelliteRoute | null = null;
/** The setting of the lasers for which the chain was found. */
let aim = laserAim();
/** Time since the last start of the messages, in ms on the screen. */
let clock = 0;
/** The change that runs now: where it starts, how many seconds it takes in the simulation, and the old chain. */
let change: { start: number; seconds: number; ids: number[]; done: boolean } | null = null;

const quickest = (): SatelliteRoute | null => satellitePath(FROM, TO, xyz, null, aim === 1);

function moveSky(old: SatelliteRoute): void {
  change ??= {
    start: moment,
    seconds: nextChain(FROM, TO, moment, old.ids, aim === 1),
    ids: old.ids,
    done: false,
  };
  const share = Math.min(1, (clock - FLIGHT) / CHANGE / MOVING);
  const smooth = share * share * (3 - 2 * share);
  moment = change.start + change.seconds * smooth;
  moveSatellites(moment, xyz);
  if (share < 1) chain = satellitePath(FROM, TO, xyz, change.ids);
  else if (!change.done) {
    change.done = true;
    chain = quickest();
  }
  if (clock > FLIGHT + CHANGE) {
    clock = 0;
    change = null;
  }
}

function stepSky(passed: number): void {
  if (!chain) moveSatellites(moment, xyz);
  if (!chain || laserAim() !== aim) {
    aim = laserAim();
    chain = quickest();
    change = null;
    clock = 0;
  }
  if (!calm && !isPaused()) clock += passed;
  if (clock > FLIGHT && chain) moveSky(chain);
}

// ---------- each frame

const cable = route(FROM, TO, 'both');
/** Usual times over satellites, with free lasers and with a fixed grid. The simulation has this pair, so there is always a time. */
const { ms: free, grid } = satelliteStats(FROM, TO) ?? { ms: cable.ms, grid: cable.ms };
/** A flight shows a little more than the longest time, with 20 ms of extra delay. */
const LONGEST = Math.max(cable.ms, grid + 20) * 1.12;

function fitCanvas(): void {
  const density = Math.min(2, devicePixelRatio || 1);
  const width = canvas.clientWidth;
  const pixels = Math.round(width * density);
  if (width !== size || canvas.width !== pixels) {
    size = width;
    canvas.height = pixels;
    canvas.width = pixels;
  }
  pen.setTransform(density, 0, 0, density, 0, 0);
  pen.clearRect(0, 0, size, size);
}

function drawFrame(passed: number): void {
  fitCanvas();
  stepSky(passed);
  drawSatellites(true);
  disk(size / 2, size / 2, size * RADIUS, GLOBE);
  for (const line of coastLines) drawCoast(line);
  drawSatellites(false);
  drawPath(cable.P, CABLE, 3);
  if (chain) {
    drawPath(chain.P, '#fff', 5);
    drawPath(chain.P, LASER, 2.5);
  }
  const time = calm ? LONGEST : Math.min(1, clock / FLIGHT) * LONGEST;
  drawMessage(cable, time, CABLE);
  // The chain of this moment moves at the usual pace, so that the dots agree with the times in the text.
  if (chain) drawMessage(chain, ((time - extraDelay()) * chain.ms) / (aim ? grid : free), LASER);
}

/** The canvas is on the screen. */
let seen = false;
let last = 0;
/** About 30 frames a second are enough here. */
const SHORTEST_FRAME = 30;
const LONGEST_FRAME = 80;
function tick(now: number): void {
  if (!seen) return;
  requestAnimationFrame(tick);
  if (now - last < SHORTEST_FRAME) return;
  const passed = Math.min(LONGEST_FRAME, now - last);
  last = now;
  drawFrame(passed);
}

/** Draws the globe while it is on the screen. */
export function startOrb(): void {
  new IntersectionObserver((entries) => {
    const visible = entries[entries.length - 1].isIntersecting;
    if (visible && !seen) {
      seen = true;
      requestAnimationFrame(tick);
    }
    seen = visible;
  }).observe(canvas);
}
