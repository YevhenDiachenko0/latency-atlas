// The moving layer of the map, drawn for every frame: messages, satellites, rain, arrivals and spreading news.
// The names of the cities are on it too, so that nothing moves over them.
import { C, RAD, RE } from '../model/geometry.ts';
import { at, city, MED, SCEN, where, works } from '../model/routes.ts';
import { moveSats, nextChain, SAT, satPath } from '../model/satellites.ts';
import { kmf, tm } from '../text/format.ts';
import type { Leg, LinkRoute, Medium, PathPoint, Route, SatelliteRoute } from '../types.ts';
import { fx, glow, o1, type Pen } from '../ui/canvas.ts';
import { calm, FONT } from '../ui/dom.ts';
import {
  type Box,
  type Handover,
  type Live,
  live,
  type RadioResult,
  S,
  type ShockResult,
  type TradeResult,
} from '../ui/state.ts';
import { wishDead } from '../ui/update.ts';
import { sat } from './icons.ts';
import { split, trace } from './lines.ts';
import { hit, hits, LAB, UI } from './names.ts';
import { cam, project } from './projection.ts';

/** A point on the canvas in pixels. For a text it is the left end of its baseline. */
type Place = [x: number, y: number];
/** A name or a remark on the map, as network.ts keeps it in LAB. */
interface MapLabel {
  /** City, and whether it is one of the two that the visitor has chosen. */
  id?: string;
  end?: boolean;
  /** Text, place, font and color. */
  n: string;
  x: number;
  y: number;
  font: string;
  col: string;
  /** The box that it fills. */
  b: Box;
}
/** A city on the map, as network.ts keeps it in hits. */
type CityDot = [id: string, x: number, y: number];

// ---------- small helpers
/** An angle in radians that is surely more than a full turn. */
const FULL_TURN = 7;

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const isFree = (box: Box, taken: Box[]): boolean => !taken.some((other) => hit(box, other));
const labelBoxes = (): Box[] => LAB.map((label: MapLabel) => label.b);
/** The color of the medium. On a mix of radio and cable the message has the color of radio. */
const colorOf = (leg: Leg): string => MED[leg.E.hy ? 'mw' : leg.m].c;

function projectCity(id: string): void {
  const [lon, lat] = at(id);
  project(lon, lat, 0, o1);
}
/** The place of the last call of project() is in sight. */
const inSight = (): boolean => o1.v > 0 && o1.x > 0 && o1.x < cam.w && o1.y > 0 && o1.y < cam.h;

function strokeLine(pen: Pen, x0: number, y0: number, x1: number, y1: number): void {
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
}
function strokeCircle(pen: Pen, x: number, y: number, radius: number): void {
  pen.beginPath();
  pen.arc(x, y, radius, 0, FULL_TURN);
  pen.stroke();
}
function fillCircle(pen: Pen, x: number, y: number, radius: number): void {
  pen.beginPath();
  pen.arc(x, y, radius, 0, FULL_TURN);
  pen.fill();
}
/** Text with a dark edge, readable on every background. */
function edgedText(pen: Pen, text: string, x: number, y: number, color: string): void {
  pen.lineWidth = 4;
  pen.strokeStyle = 'rgba(5,22,40,.82)';
  pen.strokeText(text, x, y);
  pen.fillStyle = color;
  pen.fillText(text, x, y);
}

// ---------- a message on its way
/** The tail of a message has this many pieces. */
const TAIL = 26;

/**
 * A bright head with a fading tail that follows the route, at time t.
 * With `lift` 1 it flies at the height of the route, with 0 on the ground. `size` makes it smaller on short links.
 */
function drawMessage(pen: Pen, r: Route, t: number, color: string, lift: 0 | 1, size = 1): void {
  const head = Math.min(t, r.ms);
  const span = Math.max(r.ms * 0.16, 0.02);
  // The point before this one, if it was in sight.
  let joined = false;
  let x = 0;
  let y = 0;
  let d = 0;
  for (let i = 0; i <= TAIL; i++) {
    const time = head - span * (1 - i / TAIL);
    if (time < 0) continue;
    const p = where(r, time);
    project(p.lon, p.lat, p.alt * lift, o1);
    if (!o1.v) {
      joined = false;
      continue;
    }
    if (joined && !split(d)) {
      pen.globalAlpha = (i / TAIL) ** 2;
      pen.strokeStyle = color;
      pen.lineWidth = (1 + (4.5 * i) / TAIL) * Math.max(0.5, size);
      strokeLine(pen, x, y, o1.x, o1.y);
    }
    joined = true;
    x = o1.x;
    y = o1.y;
    d = o1.d;
  }
  pen.globalAlpha = 1;
  if (!joined) return;
  glow(pen, x, y, 20 * size, color);
  pen.fillStyle = '#fff';
  fillCircle(pen, x, y, Math.max(1.6, 4.2 * size));
}

// ---------- satellites
// A message crosses in tens of milliseconds, while a satellite moves 7.6 km a second: a few hundred meters per message.
// So the sky stands still while the message flies. Between two messages it runs ahead to the moment another chain is the shortest.
/** Length of the pause between two messages in ms, if satellites are shown. */
export const HAND = 5000;
/** Shares of the pause: the satellites fly on, then the new chain is drawn next to the old one, then the old one fades. */
const MOVE = 0.42;
const DRAW = 0.36;
const FADE = 0.16;

function flyTo(seconds: number): void {
  SAT.t = seconds;
  moveSats(seconds);
}
const newHandover = (chain: SatelliteRoute): Handover => ({
  t0: SAT.t,
  s: nextChain(S.a, S.b, SAT.t, chain.ids),
  ids: chain.ids,
  old: null,
  sec: 0,
  done: false,
  grow: 0,
  fade: 0,
});

/** Moves the satellites between two messages. It draws nothing. */
export function sky(): void {
  const R = live.R;
  if (calm || !S.sats || R.mode !== 'trade' || !R.sat || !R.live || S.t < R.T * 1.1) return;
  R.hand ??= newHandover(R.live);
  const { hand } = R;
  const share = Math.min(1, live.hold / HAND);
  const flown = Math.min(1, share / MOVE);
  const eased = flown * flown * (3 - 2 * flown);
  hand.sec = Math.round(hand.s * eased);
  if (flown < 1) {
    flyTo(hand.t0 + hand.s * eased);
    R.live = satPath(S.a, S.b, SAT.xyz, hand.ids);
    return;
  }
  if (!hand.done) {
    hand.done = true;
    flyTo(hand.t0 + hand.s);
    hand.old = satPath(S.a, S.b, SAT.xyz, hand.ids);
    R.live = satPath(S.a, S.b) ?? R.live;
  }
  hand.grow = Math.min(1, (share - MOVE) / DRAW);
  hand.fade = clamp((share - MOVE - DRAW) / FADE, 0, 1);
}

/** All satellites as small squares, bright around the edge of the Earth and faint over it. */
function drawConstellation(pen: Pen): void {
  const { xyz } = SAT;
  const size = clamp(cam.k / 300, 1.2, 2.2);
  const earthX = cam.cx - cam.k * cam.ox * cam.m;
  const earthY = cam.cy + cam.k * cam.oy * cam.m;
  const strength = S.pick ? 0.4 : 1;
  pen.fillStyle = MED.sat.c;
  for (let i = 0; i < SAT.n; i++) {
    const lon = Math.atan2(xyz[i * 3 + 1], xyz[i * 3]) / RAD;
    const lat = Math.asin(xyz[i * 3 + 2] / SAT.r) / RAD;
    project(lon, lat, SAT.up, o1);
    if (!inSight()) continue;
    const besideEarth = cam.m > 0.5 && Math.hypot(o1.x - earthX, o1.y - earthY) > cam.k;
    pen.globalAlpha = strength * (besideEarth ? 0.75 : 0.13);
    pen.fillRect(o1.x - size / 2, o1.y - size / 2, size, size);
  }
  pen.globalAlpha = 1;
}

/** Is satellite i of a chain already drawn, when only a share of the path is there? */
const reached = (i: number, beams: number, share: number): boolean => i < beams && i / beams <= share + 1e-6;

/** A thin line from each satellite down to the ground, and the shadow of the lasers. */
function drawShadow(pen: Pen, chain: SatelliteRoute, points: PathPoint[], strength: number, share: number): void {
  const beams = chain.N.length - 1;
  pen.globalAlpha = 0.3 * strength;
  pen.lineWidth = 1;
  pen.fillStyle = MED.sat.c;
  for (let i = 1; reached(i, beams, share); i++) {
    const [lon, lat, height] = chain.N[i];
    project(lon, lat, 0, o1);
    if (!o1.v) continue;
    const { x, y } = o1;
    project(lon, lat, height, o1);
    strokeLine(pen, x, y, o1.x, o1.y);
    pen.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
  }
  pen.globalAlpha = 0.18 * strength;
  pen.lineWidth = 6;
  trace(pen, points, 1);
  pen.stroke();
}
/** The path of the lasers and its satellites. `share` is how much of it is there. The old chain is dashed and has no shadow. */
function drawChain(pen: Pen, chain: SatelliteRoute, strength: number, share: number, old = false): void {
  const beams = chain.N.length - 1;
  const points = share < 1 ? chain.P.slice(0, Math.ceil(share * (chain.P.length - 1)) + 1) : chain.P;
  pen.strokeStyle = MED.sat.c;
  if (!old) drawShadow(pen, chain, points, strength, share);
  pen.globalAlpha = (old ? 0.55 : 0.9) * strength;
  pen.lineWidth = 1.4;
  if (old) pen.setLineDash([4, 6]);
  trace(pen, points, 1);
  pen.stroke();
  pen.setLineDash([]);
  const size = clamp(cam.k / 50, 9, 17);
  for (let i = 1; reached(i, beams, share); i++) {
    const [lon, lat, height] = chain.N[i];
    project(lon, lat, height, o1);
    if (o1.v) sat(pen, o1.x, o1.y, size);
  }
  pen.globalAlpha = 1;
}

/** Adds a small box every 5 pixels along a route, so that a label keeps off the line. */
function addRouteBoxes(boxes: Box[], points: PathPoint[], lift: 0 | 1): void {
  let joined = false;
  let x = 0;
  let y = 0;
  for (const p of points) {
    project(p.lon, p.lat, p.alt * lift, o1);
    if (!o1.v) {
      joined = false;
      continue;
    }
    if (!joined) {
      x = o1.x;
      y = o1.y;
    }
    const steps = clamp(Math.ceil(Math.hypot(o1.x - x, o1.y - y) / 5), 1, 60);
    for (let j = 1; j <= steps; j++)
      boxes.push([x + ((o1.x - x) * j) / steps - 1, y + ((o1.y - y) * j) / steps - 1, 2, 2]);
    joined = true;
    x = o1.x;
    y = o1.y;
  }
}
const SATELLITE_LABEL = 'simulated satellites, 550 km up';
/** Writes what the satellites are next to one of them, where nothing else is in the way. Returns the box that the label fills. */
function labelSatellites(pen: Pen, R: TradeResult, chain: SatelliteRoute): Box | null {
  pen.font = `450 12.5px ${FONT}`;
  const { width } = pen.measureText(SATELLITE_LABEL);
  const taken: Box[] = [...labelBoxes(), ...UI];
  const dots: CityDot[] = hits;
  for (const [id, x, y] of dots) if (id === S.a || id === S.b) taken.push([x - 14, y - 30, 28, 44]);
  addRouteBoxes(taken, chain.P, 1);
  addRouteBoxes(taken, R.light.P, 0);
  addRouteBoxes(taken, R.best.P, 1);
  addRouteBoxes(taken, R.glass.P, 0);
  const fits = ([x, y]: Place): boolean =>
    x > 6 && x + width < cam.w - 6 && y > 14 && y < cam.h - 8 && isFree([x - 2, y - 11, width + 4, 15], taken);
  for (let i = 1; i < chain.N.length - 1; i++) {
    const [lon, lat, height] = chain.N[i];
    project(lon, lat, height, o1);
    if (!o1.v) continue;
    const { x, y } = o1;
    const places: Place[] = [
      [x - width / 2, y - 15],
      [x + 18, y + 4],
      [x - width - 18, y + 4],
      [x - width / 2, y + 24],
      [x - width - 14, y - 9],
      [x + 14, y + 17],
      [x + 14, y - 9],
      [x - width - 14, y + 17],
    ];
    const place = places.find(fits);
    if (!place) continue;
    const [left, baseline] = place;
    pen.textAlign = 'left';
    pen.lineWidth = 3.5;
    pen.strokeStyle = 'rgba(5,22,40,.8)';
    pen.strokeText(SATELLITE_LABEL, left, baseline);
    pen.fillStyle = '#ddd3ff';
    pen.fillText(SATELLITE_LABEL, left, baseline);
    return [left - 4, baseline - 14, width + 8, 20];
  }
  return null;
}
/** The box of that label, so that the note about the cable keeps off it. */
let satelliteLabel: Box | null = null;

/** The constellation, the chain that carries the message, and the message on it. */
function drawSatellites(pen: Pen, R: TradeResult): void {
  satelliteLabel = null;
  drawConstellation(pen);
  const chain = R.live;
  if (!chain || !R.sat || S.pick) return;
  const strength = S.look && S.look !== 'sat' ? 0.18 : 1;
  if (R.hand?.old) {
    drawChain(pen, R.hand.old, strength * (1 - R.hand.fade), 1, true);
    drawChain(pen, chain, strength, R.hand.grow);
  } else drawChain(pen, chain, strength, 1);
  if (R.hand) return;
  // This chain is a little faster or slower than the median, and the message arrives at the median.
  drawMessage(pen, chain, (S.t * chain.ms) / R.sat.ms, MED.sat.c, 1);
  satelliteLabel = labelSatellites(pen, R, chain);
}

// ---------- one message between two cities
/** The arrival time as Live keeps it: text, place and box. */
type ArrivalTime = NonNullable<Live['RES']>;

/** Finds a free place for the arrival time near the name of the city. The dot of the city stands at (x, y). */
export function result(label: MapLabel, x: number, y: number): ArrivalTime {
  const R = live.R;
  if (R.mode !== 'trade') throw new Error('Only a route between two cities has an arrival time');
  fx.font = `600 15px ${FONT}`;
  const text = tm(R.best);
  const { width } = fx.measureText(text);
  const boxAt = ([left, baseline]: Place): Box => [left - 4, baseline - 14, width + 8, 18];
  const [nameX, nameY, nameWidth, nameHeight] = label.b;
  const taken: Box[] = [
    ...UI,
    ...LAB.filter((other: MapLabel) => other !== label).map((other: MapLabel) => other.b),
    [nameX, nameY + 4, nameWidth, nameHeight - 8],
    [x - 11, y - 11, 22, 22],
  ];
  const middle = label.x + (nameWidth - 8 - width) / 2;
  const away = label.y < y - 6 ? -19 : 19;
  // Six places: beyond the name, on its other side, under, above, right and left of the dot.
  const wanted: Place[] = [
    [middle, label.y + away],
    [middle, label.y - away],
    [x - width / 2, y + 33],
    [x - width / 2, y - 21],
    [x + 18, y + 5],
    [x - 18 - width, y + 5],
  ];
  const places = wanted.map(([left, baseline]): Place => [clamp(left, 8, cam.w - width - 8), baseline]);
  const fits = (place: Place): boolean => place[1] > 16 && place[1] < cam.h - 6 && isFree(boxAt(place), taken);
  const place = places.find(fits) ?? places[0];
  return { s: text, x: place[0], y: place[1], b: boxAt(place) };
}

const ARRIVAL_COLORS: Record<Medium, string> = { mw: '#ff9db8', hf: '#ffc997', fib: '#a9ddff' };
/** The arrival time, written at the city where the message has just arrived. */
function drawArrivalTime(pen: Pen, best: LinkRoute): void {
  const named = LAB.some((label: MapLabel) => label.end && label.id === S.b);
  const onMap = hits.some(([id]: CityDot) => id === S.b);
  if (!named || !onMap || !live.RES) return;
  const { s, x, y } = live.RES;
  pen.font = `600 15px ${FONT}`;
  edgedText(pen, s, x, y, ARRIVAL_COLORS[best.legs[best.legs.length - 1].m]);
}

/** Rain falls on the towers of a route. */
function drawRain(pen: Pen, r: LinkRoute, now: number): void {
  pen.strokeStyle = 'rgba(190,225,255,.75)';
  pen.lineWidth = 1.1;
  for (const leg of r.legs) {
    if (leg.m !== 'mw' && !leg.E.hy) continue;
    const drops = clamp((leg.E.geo * cam.k) / RE / 7, 10, 70);
    pen.beginPath();
    for (let j = 0; j < drops; j++) {
      const p = where(r, leg.t0 + leg.ms * ((j * 0.618) % 1));
      project(p.lon, p.lat, 0, o1);
      if (!o1.v) continue;
      const fallen = (now / 620 + j * 0.37) % 1;
      const x = o1.x + ((j * 37) % 26) - 13;
      const y = o1.y - 34 + fallen * 40;
      pen.moveTo(x, y);
      pen.lineTo(x - 2.5, y + 8);
    }
    pen.stroke();
  }
}

/** A flash and three rings at the city where the message arrives. */
function drawArrival(pen: Pen, seconds: number): void {
  if (seconds >= 1.6) return;
  projectCity(S.b);
  if (!o1.v) return;
  const { x, y } = o1;
  pen.globalAlpha = Math.max(0, 1 - seconds / 0.5);
  glow(pen, x, y, 72, '#ffffff');
  pen.strokeStyle = '#fff';
  pen.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const share = clamp((seconds - i * 0.16) / 1.1, 0, 1);
    if (share === 0 || share === 1) continue;
    pen.globalAlpha = (1 - share) * 0.9;
    strokeCircle(pen, x, y, 12 + 74 * share);
  }
  pen.globalAlpha = 1;
}
/** Two rings when the message over the satellites arrives before all others. */
function drawSatelliteArrival(pen: Pen, share: number): void {
  if (share >= 1) return;
  projectCity(S.b);
  if (!o1.v) return;
  pen.strokeStyle = MED.sat.c;
  pen.lineWidth = 2;
  pen.globalAlpha = 1 - share;
  if (share > 0) strokeCircle(pen, o1.x, o1.y, 12 + 34 * share);
  if (share > 0.3) strokeCircle(pen, o1.x, o1.y, 12 + 34 * (share - 0.3));
  pen.globalAlpha = 1;
}

/** A small note next to the moving thing at (x, y), tied to it with a short line. */
function drawNote(pen: Pen, text: string, x: number, y: number, color: string): void {
  pen.font = `500 13px ${FONT}`;
  pen.textAlign = 'left';
  const width = pen.measureText(text).width + 20;
  const taken: Box[] = [...labelBoxes(), ...UI];
  if (satelliteLabel) taken.push(satelliteLabel);
  // Middle of the note, measured from the moving thing.
  const shifts: Place[] = [
    [0, -34],
    [0, 34],
    [width / 2 + 30, 0],
    [-width / 2 - 30, 0],
    [0, -70],
    [0, 70],
    [-width / 3, 34],
    [width / 3, 34],
    [-width / 3, -34],
    [width / 3, -34],
  ];
  const places = shifts.map(
    ([dx, dy]): Place => [clamp(x + dx - width / 2, 8, cam.w - width - 8), clamp(y + dy, 18, cam.h - 18)],
  );
  const place = places.find(([left, middle]) => isFree([left, middle - 13, width, 26], taken));
  if (!place) return;
  const [left, middle] = place;
  pen.strokeStyle = color;
  pen.lineWidth = 1;
  strokeLine(pen, x, y, clamp(x, left + 8, left + width - 8), middle + 13 * Math.sign(y - middle));
  pen.fillStyle = 'rgba(5,22,41,.88)';
  pen.beginPath();
  pen.roundRect(left, middle - 13, width, 26, 8);
  pen.fill();
  pen.stroke();
  pen.fillStyle = '#fff';
  pen.fillText(text, left + 10, middle + 4.5);
}
/** While radio has arrived and the cable has not: how far the message in the cable still has to go. */
function drawCableNote(pen: Pen, glass: LinkRoute): void {
  const p = where(glass, S.t);
  project(p.lon, p.lat, 0, o1);
  const left = glass.len * (1 - S.t / glass.ms);
  if (left > 1 && inSight()) drawNote(pen, `Cable: ${kmf(left)} km to go`, o1.x, o1.y, MED.fib.c);
}

function drawTrade(pen: Pen, R: TradeResult, now: number): void {
  const { best, glass, wish } = R;
  if (!SCEN[S.sc].mw) drawRain(pen, R.dead ?? R.clear, now);
  if (wish && !wishDead(wish)) drawMessage(pen, wish, S.t, MED[wish.legs[0].m].c, 1, 0.6);
  drawMessage(pen, R.light, S.t, MED.light.c, 0);
  drawMessage(pen, glass, S.t, MED.fib.c, 0);
  if (best !== glass) drawMessage(pen, best, S.t, colorOf(best.legs[where(best, S.t).li]), 1);
  if (S.arr && S.t >= best.ms) drawArrival(pen, (now - S.arr) / 1000);
  if (best !== glass && S.t >= best.ms && S.t < glass.ms) drawCableNote(pen, glass);
  if (R.live && R.sat && R.sat.ms < best.ms && S.t >= R.sat.ms)
    drawSatelliteArrival(pen, (S.t - R.sat.ms) / (R.T * 0.12));
}

// ---------- all radio links
/** A dot on every link, each looping at the same true relative speed: one millisecond takes a ninth of a second. */
function drawRadio(pen: Pen, R: RadioResult): void {
  const weather = SCEN[S.sc];
  for (const r of R.air) {
    const { E } = r.legs[0];
    const pixels = (E.geo * cam.k) / RE;
    if (pixels <= 35 || !works(E, weather)) continue;
    const t = (S.rt / 110 + r.o) % (r.ms + 5);
    drawMessage(pen, r, t, MED[E.hy ? 'fib' : E.m].c, 1, Math.min(1, pixels / 135));
  }
}

// ---------- news that spreads to all cities
/** The flat map ends at these latitudes, in radians. */
const SOUTH_END = -1.1;
const NORTH_END = 1.46;

/** Draws the circle around a place that light has reached, and returns its points. The angle is seen from the center of the Earth. */
function lightCircle(pen: Pen, lon: number, lat: number, angle: number): Place[] {
  const points: Place[] = [];
  const sinLat = Math.sin(lat * RAD);
  const cosLat = Math.cos(lat * RAD);
  const sinAngle = Math.sin(angle);
  const cosAngle = Math.cos(angle);
  let joined = false;
  let d = 0;
  pen.beginPath();
  for (let i = 0; i <= 160; i++) {
    const bearing = (i / 160) * 2 * Math.PI;
    const y = Math.asin(sinLat * cosAngle + cosLat * sinAngle * Math.cos(bearing));
    const x = lon * RAD + Math.atan2(Math.sin(bearing) * sinAngle * cosLat, cosAngle - sinLat * Math.sin(y));
    project(x / RAD, y / RAD, 0, o1);
    if (!o1.v || (cam.m < 0.5 && (y < SOUTH_END || y > NORTH_END))) {
      joined = false;
      continue;
    }
    if (joined && !split(d)) pen.lineTo(o1.x, o1.y);
    else pen.moveTo(o1.x, o1.y);
    joined = true;
    d = o1.d;
    points.push([o1.x, o1.y]);
  }
  pen.stroke();
  return points;
}
/** Where the word "light" may stand, as shares of the circle, the best first. */
const WORD_PLACES = [0.2, 0.28, 0.12, 0.7, 0.8, 0.5, 0.05, 0.4, 0.6, 0.9];
function labelLight(pen: Pen, circle: Place[]): void {
  const taken: Box[] = [...labelBoxes(), ...UI];
  for (const share of WORD_PLACES) {
    const point = circle[Math.floor(share * circle.length)];
    if (!point) return;
    const [x, y] = point;
    if (x <= 20 || x >= cam.w - 60 || y <= 20 || y >= cam.h - 20) continue;
    if (!isFree([x + 6, y - 14, 36, 18], taken)) continue;
    pen.globalAlpha = 1;
    pen.font = `italic 500 14px ${FONT}`;
    pen.textAlign = 'left';
    edgedText(pen, 'light', x + 8, y, '#fff');
    return;
  }
}
/** Light runs away from the first city in a circle, and every city that the news reaches gets a dot and a ring. */
function drawNews(pen: Pen, R: ShockResult): void {
  const { lon, lat } = city[S.a];
  const angle = (S.t * C) / RE;
  if (angle > 0 && angle < Math.PI) {
    pen.strokeStyle = '#fff';
    pen.globalAlpha = 0.95;
    pen.lineWidth = 1.6;
    const circle = lightCircle(pen, lon, lat, angle);
    if (angle > 0.06 && angle < 2.8) labelLight(pen, circle);
  }
  pen.globalAlpha = 1;
  pen.lineWidth = 2;
  for (const { id, r, kind } of R.hits) {
    // The list starts with the nearest city in time.
    if (r.ms > S.t) break;
    projectCity(id);
    if (!o1.v) continue;
    const share = Math.min(1, (S.t - r.ms) / (R.T * 0.1));
    pen.globalAlpha = 0.9;
    pen.fillStyle = MED[kind].c;
    fillCircle(pen, o1.x, o1.y, 5);
    pen.globalAlpha = 1 - share;
    pen.strokeStyle = MED[kind].c;
    strokeCircle(pen, o1.x, o1.y, 5 + 26 * share);
    pen.globalAlpha = 1;
  }
}

// ---------- the whole layer
/** The visitor has chosen the first city: a ring around it, and a line to the mouse. */
function drawPick(pen: Pen, id: string, now: number): void {
  projectCity(id);
  pen.strokeStyle = '#fff';
  if (o1.v) {
    pen.lineWidth = 2.5;
    strokeCircle(pen, o1.x, o1.y, 15 + 3 * Math.sin(now / 260));
  }
  if (!S.ptr) return;
  pen.setLineDash([3, 6]);
  pen.lineWidth = 1.5;
  strokeLine(pen, o1.x, o1.y, S.ptr[0], S.ptr[1]);
  pen.setLineDash([]);
}

/** Draws one frame. `now` is the time of the browser in ms, for what moves without the clock of the page. */
export function drawFx(now: number): void {
  const pen = fx;
  const R = live.R;
  pen.setTransform(live.dpr, 0, 0, live.dpr, 0, 0);
  pen.clearRect(0, 0, cam.w, cam.h);
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  if (R.mode === 'trade') {
    if (S.sats) drawSatellites(pen, R);
    if (!S.pick) drawTrade(pen, R, now);
  } else if (R.mode === 'radio') {
    if (!calm) drawRadio(pen, R);
  } else if (R.mode === 'shock') drawNews(pen, R);
  if (S.pick) drawPick(pen, S.pick, now);
  const labels: MapLabel[] = LAB;
  pen.textAlign = 'left';
  for (const label of labels) {
    pen.font = label.font;
    edgedText(pen, label.n, label.x, label.y, label.col);
  }
  if (R.mode === 'trade' && !S.pick && S.t >= R.best.ms) drawArrivalTime(pen, R.best);
}
