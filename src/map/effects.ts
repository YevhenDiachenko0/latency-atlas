// The moving layer of the map, drawn for every frame: messages, satellites, rain, arrivals and spreading news.
// The names of the cities are on it too, so that nothing moves over them.

import { EARTH_RADIUS, LIGHT, RAD } from '../model/geometry.ts';
import { city, MEDIA, pointOf, positionAt, WEATHERS, works } from '../model/routes.ts';
import { moveSatellites, SATELLITES, type Search, satellitePath, searchOn, startSearch } from '../model/satellites.ts';
import { formatKm } from '../text/format.ts';
import type { Leg, LinkRoute, Medium, PathPoint, Route, SatelliteRoute } from '../types.ts';
import { effectsPen, glow, type Pen, sharedSpot, strokeLine } from '../ui/canvas.ts';
import { calm, FONT } from '../ui/dom.ts';
import { wake } from '../ui/frames.ts';
import { type Box, type Handover, live, type RadioResult, S, type ShockResult, type TradeResult } from '../ui/state.ts';
import { wishBlocked } from '../ui/update.ts';
import { drawSatellite } from './icons.ts';
import { crossesMapEdge, IN_THEORY, NO_DASH, trace } from './lines.ts';
import { cityDots, mapLabels, mapPanels, overlap } from './names.ts';
import { cam, project } from './projection.ts';
import { moveSwarm, place, swarm, trackOf } from './tracks.ts';

/** A point on the canvas in pixels. For a text it is the left end of its baseline. */
type Place = [x: number, y: number];
// ---------- small helpers
/** An angle in radians that is surely more than a full turn. */
const FULL_TURN = 7;

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const isFree = (box: Box, taken: Box[]): boolean => !taken.some((other) => overlap(box, other));
const labelBoxes = (): Box[] => mapLabels.map((label) => label.b);
/** The color of the medium. On a mix of radio and cable the message has the color of radio. */
const colorOf = (leg: Leg): string => MEDIA[leg.E.hy ? 'mw' : leg.m].c;

function projectCity(id: string): void {
  const [lon, lat] = pointOf(id);
  project(lon, lat, 0, sharedSpot);
}
/** The place of the last call of project() is in sight. */
const inSight = (): boolean =>
  sharedSpot.v > 0 && sharedSpot.x > 0 && sharedSpot.x < cam.w && sharedSpot.y > 0 && sharedSpot.y < cam.h;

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
    const p = positionAt(r, time);
    project(p.lon, p.lat, p.alt * lift, sharedSpot);
    if (!sharedSpot.v) {
      joined = false;
      continue;
    }
    if (joined && !crossesMapEdge(d)) {
      pen.globalAlpha = (i / TAIL) ** 2;
      pen.strokeStyle = color;
      pen.lineWidth = (1 + (4.5 * i) / TAIL) * Math.max(0.5, size);
      strokeLine(pen, x, y, sharedSpot.x, sharedSpot.y);
    }
    joined = true;
    x = sharedSpot.x;
    y = sharedSpot.y;
    d = sharedSpot.d;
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
export const HANDOVER_MS = 5000;
/** Shares of the pause: the satellites fly on, then the new chain is drawn next to the old one, then the old one fades. */
const MOVE = 0.42;
const DRAW = 0.36;
const FADE = 0.16;

function flyTo(seconds: number): void {
  SATELLITES.t = seconds;
  moveSatellites(seconds);
}

/** Which chain comes next. The search takes too long for one frame, so it goes on a little in each frame while the message flies. */
let search: Search | null = null;
function searchFor(chain: SatelliteRoute): Search {
  const known = search?.from === SATELLITES.t && search.ids === chain.ids && search.a === S.a && search.b === S.b;
  if (!search || !known) search = startSearch(S.a, S.b, SATELLITES.t, chain.ids);
  return search;
}
/** Seconds until another chain is the quickest. */
function waitFor(chain: SatelliteRoute): number {
  const rest = searchFor(chain);
  while (!rest.done) searchOn(rest);
  return rest.seconds;
}

const newHandover = (chain: SatelliteRoute): Handover => ({
  t0: SATELLITES.t,
  s: waitFor(chain),
  ids: chain.ids,
  old: null,
  sec: 0,
  done: false,
  grow: 0,
  fade: 0,
});

/** Moves the satellites between two messages. It draws nothing. */
export function moveSky(): void {
  const R = live.R;
  if (calm || R.mode !== 'trade' || !R.sat || !R.live) return;
  if (S.t < R.T * 1.1) {
    if (!live.flight) searchOn(searchFor(R.live));
    return;
  }
  R.hand ??= newHandover(R.live);
  const { hand } = R;
  const share = Math.min(1, live.hold / HANDOVER_MS);
  const flown = Math.min(1, share / MOVE);
  const eased = flown * flown * (3 - 2 * flown);
  hand.sec = Math.round(hand.s * eased);
  if (flown < 1) {
    flyTo(hand.t0 + hand.s * eased);
    R.live = satellitePath(S.a, S.b, SATELLITES.xyz, hand.ids);
    return;
  }
  if (!hand.done) {
    hand.done = true;
    flyTo(hand.t0 + hand.s);
    hand.old = satellitePath(S.a, S.b, SATELLITES.xyz, hand.ids);
    R.live = satellitePath(S.a, S.b) ?? R.live;
  }
  hand.grow = Math.min(1, (share - MOVE) / DRAW);
  hand.fade = clamp((share - MOVE - DRAW) / FADE, 0, 1);
}

const sky = swarm(SATELLITES.n, SATELLITES.up);
/** The moment that `sky` shows. */
let skyTime = Number.NaN;

/** All satellites as small squares, bright around the edge of the Earth and faint over it. */
function drawConstellation(pen: Pen): void {
  if (skyTime !== SATELLITES.t) {
    skyTime = SATELLITES.t;
    moveSwarm(sky, SATELLITES.xyz, SATELLITES.r);
  }
  const { x, y, v } = place(sky, 1);
  const size = clamp(cam.k / 300, 1.2, 2.2);
  const earthX = cam.cx - cam.k * cam.ox * cam.m;
  const earthY = cam.cy + cam.k * cam.oy * cam.m;
  const strength = S.pick ? 0.4 : 1;
  pen.fillStyle = MEDIA.sat.c;
  for (let i = 0; i < SATELLITES.n; i++) {
    if (!v[i] || x[i] <= 0 || x[i] >= cam.w || y[i] <= 0 || y[i] >= cam.h) continue;
    const besideEarth = cam.m > 0.5 && Math.hypot(x[i] - earthX, y[i] - earthY) > cam.k;
    pen.globalAlpha = strength * (besideEarth ? 0.75 : 0.13);
    pen.fillRect(x[i] - size / 2, y[i] - size / 2, size, size);
  }
  pen.globalAlpha = 1;
}

/** Is satellite i of a chain already drawn, when only a share of the path is there? */
const reached = (i: number, beams: number, share: number): boolean => i < beams && i / beams <= share + 1e-6;

/** A thin line from each satellite down to the ground. */
function drawHeights(pen: Pen, chain: SatelliteRoute, strength: number, share: number): void {
  const beams = chain.N.length - 1;
  pen.globalAlpha = 0.3 * strength;
  pen.lineWidth = 1;
  pen.fillStyle = MEDIA.sat.c;
  for (let i = 1; reached(i, beams, share); i++) {
    const [lon, lat, height] = chain.N[i];
    project(lon, lat, 0, sharedSpot);
    if (!sharedSpot.v) continue;
    const { x, y } = sharedSpot;
    project(lon, lat, height, sharedSpot);
    strokeLine(pen, x, y, sharedSpot.x, sharedSpot.y);
    pen.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
  }
}
/** The path of the lasers and its satellites. `share` is how much of it is there. The path is dashed, because it's a simulation. */
function drawChain(pen: Pen, chain: SatelliteRoute, strength: number, share: number, old = false): void {
  const beams = chain.N.length - 1;
  const points = share < 1 ? Math.ceil(share * (chain.P.length - 1)) + 1 : chain.P.length;
  pen.strokeStyle = MEDIA.sat.c;
  if (!old) drawHeights(pen, chain, strength, share);
  pen.globalAlpha = (old ? 0.55 : 0.9) * strength;
  pen.lineWidth = 1.5;
  pen.setLineDash(IN_THEORY);
  trace(pen, chain.P, 1, points);
  pen.stroke();
  pen.setLineDash(NO_DASH);
  const size = clamp(cam.k / 50, 9, 17);
  for (let i = 1; reached(i, beams, share); i++) {
    const [lon, lat, height] = chain.N[i];
    project(lon, lat, height, sharedSpot);
    if (sharedSpot.v) drawSatellite(pen, sharedSpot.x, sharedSpot.y, size);
  }
  pen.globalAlpha = 1;
}

/** Adds a small box every 5 pixels along a route, so that a label keeps off the line. */
function addRouteBoxes(boxes: Box[], points: PathPoint[], lift: 0 | 1): void {
  const { x, y, v } = place(trackOf(points), lift);
  for (let i = 0; i < points.length; i++) {
    if (!v[i]) continue;
    // The first point in sight has only its own box.
    const from = i > 0 && v[i - 1] ? i - 1 : i;
    const acrossX = x[i] - x[from];
    const acrossY = y[i] - y[from];
    const steps = clamp(Math.ceil(Math.hypot(acrossX, acrossY) / 5), 1, 60);
    for (let j = 1; j <= steps; j++)
      boxes.push([x[from] + (acrossX * j) / steps - 1, y[from] + (acrossY * j) / steps - 1, 2, 2]);
  }
}
const SATELLITE_LABEL = 'simulated satellites, 550 km up';
/** Finds a place for the label next to a satellite, where nothing else is in the way. */
function placeSatelliteLabel(R: TradeResult, chain: SatelliteRoute, width: number): Place | null {
  const taken: Box[] = [...labelBoxes(), ...mapPanels];
  for (const [id, x, y] of cityDots) if (id === S.a || id === S.b) taken.push([x - 14, y - 30, 28, 44]);
  addRouteBoxes(taken, chain.P, 1);
  addRouteBoxes(taken, R.light.P, 0);
  addRouteBoxes(taken, R.best.P, 1);
  addRouteBoxes(taken, R.glass.P, 0);
  const fits = ([x, y]: Place): boolean =>
    x > 6 && x + width < cam.w - 6 && y > 14 && y < cam.h - 8 && isFree([x - 2, y - 11, width + 4, 15], taken);
  for (let i = 1; i < chain.N.length - 1; i++) {
    const [lon, lat, height] = chain.N[i];
    project(lon, lat, height, sharedSpot);
    if (!sharedSpot.v) continue;
    const { x, y } = sharedSpot;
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
    if (place) return place;
  }
  return null;
}

/** The last place of the label. It holds until the still layer is drawn again, a panel moves or the chain changes. */
const labeled = {
  labels: null as typeof mapLabels | null,
  panels: null as Box[] | null,
  chain: null as SatelliteRoute | null,
  place: null as Place | null,
};
/** Writes what the satellites are. Returns the box that the label fills. */
function labelSatellites(pen: Pen, R: TradeResult, chain: SatelliteRoute): Box | null {
  pen.font = `450 12.5px ${FONT}`;
  const { width } = pen.measureText(SATELLITE_LABEL);
  if (labeled.labels !== mapLabels || labeled.panels !== mapPanels || labeled.chain !== chain) {
    labeled.labels = mapLabels;
    labeled.panels = mapPanels;
    labeled.chain = chain;
    labeled.place = placeSatelliteLabel(R, chain, width);
  }
  if (!labeled.place) return null;
  const [left, baseline] = labeled.place;
  pen.textAlign = 'left';
  pen.lineWidth = 3.5;
  pen.strokeStyle = 'rgba(5,22,40,.8)';
  pen.strokeText(SATELLITE_LABEL, left, baseline);
  pen.fillStyle = '#ddd3ff';
  pen.fillText(SATELLITE_LABEL, left, baseline);
  return [left - 4, baseline - 14, width + 8, 20];
}
/** The box of that label, so that the note about the cable keeps off it. */
let satelliteLabel: Box | null = null;

/** The constellation, the chain that carries the message, and the message on it. */
function drawSatellites(pen: Pen, R: TradeResult): void {
  satelliteLabel = null;
  drawConstellation(pen);
  const chain = R.live;
  if (!chain || !R.sat || S.pick) return;
  const strength = S.lane && S.lane !== 'sat' ? 0.18 : 1;
  if (R.hand?.old) {
    drawChain(pen, R.hand.old, strength * (1 - R.hand.fade), 1, true);
    drawChain(pen, chain, strength, R.hand.grow);
  } else drawChain(pen, chain, strength, 1);
  if (R.hand) return;
  // This chain is a little faster or slower than the median, and the message arrives at the median.
  drawMessage(pen, chain, (S.t * chain.ms) / R.sat.ms, MEDIA.sat.c, 1);
  satelliteLabel = labelSatellites(pen, R, chain);
}

// ---------- one message between two cities
const ARRIVAL_COLORS: Record<Medium, string> = { mw: '#ff9db8', hf: '#ffc997', fib: '#a9ddff' };
/** The arrival time, written at the city where the message has just arrived. */
function drawArrivalTime(pen: Pen, best: LinkRoute): void {
  const named = mapLabels.some((label) => label.end && label.id === S.b);
  const onMap = cityDots.some(([id]) => id === S.b);
  if (!named || !onMap || !live.arrivalLabel) return;
  const { s, x, y } = live.arrivalLabel;
  pen.font = `600 15px ${FONT}`;
  edgedText(pen, s, x, y, ARRIVAL_COLORS[best.legs[best.legs.length - 1].m]);
}

/** Rain falls on the towers of a route. */
function drawRain(pen: Pen, r: LinkRoute, now: number): void {
  pen.strokeStyle = 'rgba(190,225,255,.75)';
  pen.lineWidth = 1.1;
  for (const leg of r.legs) {
    if (leg.m !== 'mw' && !leg.E.hy) continue;
    wake();
    const drops = clamp((leg.E.geo * cam.k) / EARTH_RADIUS / 7, 10, 70);
    pen.beginPath();
    for (let j = 0; j < drops; j++) {
      const p = positionAt(r, leg.t0 + leg.ms * ((j * 0.618) % 1));
      project(p.lon, p.lat, 0, sharedSpot);
      if (!sharedSpot.v) continue;
      const fallen = (now / 620 + j * 0.37) % 1;
      const x = sharedSpot.x + ((j * 37) % 26) - 13;
      const y = sharedSpot.y - 34 + fallen * 40;
      pen.moveTo(x, y);
      pen.lineTo(x - 2.5, y + 8);
    }
    pen.stroke();
  }
}

/** A flash and three rings at the city where the message arrives. */
function drawArrival(pen: Pen, seconds: number): void {
  if (seconds >= 1.6) return;
  wake();
  projectCity(S.b);
  if (!sharedSpot.v) return;
  const { x, y } = sharedSpot;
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
  if (!sharedSpot.v) return;
  pen.strokeStyle = MEDIA.sat.c;
  pen.lineWidth = 2;
  pen.globalAlpha = 1 - share;
  if (share > 0) strokeCircle(pen, sharedSpot.x, sharedSpot.y, 12 + 34 * share);
  if (share > 0.3) strokeCircle(pen, sharedSpot.x, sharedSpot.y, 12 + 34 * (share - 0.3));
  pen.globalAlpha = 1;
}

/** A small note next to the moving thing at (x, y), tied to it with a short line. */
function drawNote(pen: Pen, text: string, x: number, y: number, color: string): void {
  pen.font = `500 13px ${FONT}`;
  pen.textAlign = 'left';
  const width = pen.measureText(text).width + 20;
  const taken: Box[] = [...labelBoxes(), ...mapPanels];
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
  const p = positionAt(glass, S.t);
  project(p.lon, p.lat, 0, sharedSpot);
  const left = glass.len * (1 - S.t / glass.ms);
  if (left > 1 && inSight())
    drawNote(pen, `Cable: ${formatKm(left)} km to go`, sharedSpot.x, sharedSpot.y, MEDIA.fib.c);
}

function drawTrade(pen: Pen, R: TradeResult, now: number): void {
  const { best, cable, wish } = R;
  if (wish && !wishBlocked(wish)) drawMessage(pen, wish, S.t, MEDIA[wish.legs[0].m].c, 1, 0.6);
  drawMessage(pen, R.light, S.t, MEDIA.light.c, 0);
  if (R.live && R.sat && S.t >= R.sat.ms && (!S.actual || R.sat.ms < best.ms))
    drawSatelliteArrival(pen, (S.t - R.sat.ms) / (R.T * 0.12));
  if (!S.actual) return;
  if (!WEATHERS[S.weather].mw) drawRain(pen, R.dead ?? R.clear, now);
  if (cable) drawMessage(pen, cable, S.t, MEDIA.fib.c, 0);
  if (best !== cable) drawMessage(pen, best, S.t, colorOf(best.legs[positionAt(best, S.t).li]), 1);
  if (S.arrivedAt && S.t >= best.ms) drawArrival(pen, (now - S.arrivedAt) / 1000);
  if (cable && best !== cable && S.t >= best.ms && S.t < cable.ms) drawCableNote(pen, cable);
}

// ---------- all links of one kind
/** A dot on every link, each looping at the same true relative speed: one millisecond takes a ninth of a second. */
function drawRadio(pen: Pen, R: RadioResult): void {
  const weather = WEATHERS[S.weather];
  for (const r of R.moving) {
    const { E } = r.legs[0];
    const pixels = (E.geo * cam.k) / EARTH_RADIUS;
    if (pixels <= 35 || !works(E, weather)) continue;
    // Many cables lie close together, so their dots are smaller.
    const largest = R.medium === 'fib' ? 0.6 : 1;
    const t = (S.radioTime / 110 + r.o) % (r.ms + 5);
    drawMessage(pen, r, t, MEDIA[E.hy ? 'fib' : E.m].c, 1, Math.min(largest, pixels / 135));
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
    project(x / RAD, y / RAD, 0, sharedSpot);
    if (!sharedSpot.v || (cam.m < 0.5 && (y < SOUTH_END || y > NORTH_END))) {
      joined = false;
      continue;
    }
    if (joined && !crossesMapEdge(d)) pen.lineTo(sharedSpot.x, sharedSpot.y);
    else pen.moveTo(sharedSpot.x, sharedSpot.y);
    joined = true;
    d = sharedSpot.d;
    points.push([sharedSpot.x, sharedSpot.y]);
  }
  pen.stroke();
  return points;
}
/** Where the word "light" may stand, as shares of the circle, the best first. */
const WORD_PLACES = [0.2, 0.28, 0.12, 0.7, 0.8, 0.5, 0.05, 0.4, 0.6, 0.9];
function labelLight(pen: Pen, circle: Place[]): void {
  const taken: Box[] = [...labelBoxes(), ...mapPanels];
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
  const angle = (S.t * LIGHT) / EARTH_RADIUS;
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
    if (!sharedSpot.v) continue;
    const share = Math.min(1, (S.t - r.ms) / (R.T * 0.1));
    pen.globalAlpha = 0.9;
    pen.fillStyle = MEDIA[kind].c;
    fillCircle(pen, sharedSpot.x, sharedSpot.y, 5);
    pen.globalAlpha = 1 - share;
    pen.strokeStyle = MEDIA[kind].c;
    strokeCircle(pen, sharedSpot.x, sharedSpot.y, 5 + 26 * share);
    pen.globalAlpha = 1;
  }
}

// ---------- the whole layer
/** The visitor has chosen the first city: a ring around it, and a line to the mouse. */
function drawPick(pen: Pen, id: string, now: number): void {
  wake();
  projectCity(id);
  pen.strokeStyle = '#fff';
  if (sharedSpot.v) {
    pen.lineWidth = 2.5;
    strokeCircle(pen, sharedSpot.x, sharedSpot.y, 15 + 3 * Math.sin(now / 260));
  }
  if (!S.pointer) return;
  pen.setLineDash([3, 6]);
  pen.lineWidth = 1.5;
  strokeLine(pen, sharedSpot.x, sharedSpot.y, S.pointer[0], S.pointer[1]);
  pen.setLineDash([]);
}

/** Draws one frame. `now` is the time of the browser in ms, for what moves without the clock of the page. That asks for the next frame itself. */
export function drawEffects(now: number): void {
  const pen = effectsPen;
  const R = live.R;
  pen.setTransform(live.dpr, 0, 0, live.dpr, 0, 0);
  pen.clearRect(0, 0, cam.w, cam.h);
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  if (R.mode === 'trade') {
    if (S.theory && R.medium === 'all') drawSatellites(pen, R);
    if (!S.pick) drawTrade(pen, R, now);
  } else if (R.mode === 'radio') {
    // With reduced motion the dots wait for the button Play.
    if (!calm || S.radioTime) drawRadio(pen, R);
  } else if (R.mode === 'shock') drawNews(pen, R);
  if (S.pick) drawPick(pen, S.pick, now);
  pen.textAlign = 'left';
  for (const label of mapLabels) {
    pen.font = label.font;
    edgedText(pen, label.n, label.x, label.y, label.col);
  }
  if (R.mode === 'trade' && S.actual && !S.pick && S.t >= R.best.ms) drawArrivalTime(pen, R.best);
}
