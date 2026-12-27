// Cities, their names and all other words on the map. Each word takes a place where it covers no panel, no route and no other word.
// Most words are only placed here. effects.ts writes them above the moving layer.
import { DATA } from '../data/index.ts';
import { wrapLongitude } from '../model/geometry.ts';
import { positionAt, WEATHERS, works } from '../model/routes.ts';
import { labeledTime } from '../text/format.ts';
import type { City, Leg, PathPoint, Route } from '../types.ts';
import { glow, type Pen, sharedSpot } from '../ui/canvas.ts';
import { $, FONT } from '../ui/dom.ts';
import { type Box, live, S, type TradeResult } from '../ui/state.ts';
import { wishBlocked } from '../ui/update.ts';
import { DARK, drawRack, FULL_CIRCLE } from './icons.ts';
import { cam, project } from './projection.ts';
import { place, trackOf } from './tracks.ts';

/** effects.ts writes the arrival time in the same font. */
const ARRIVAL_FONT = `600 15px ${FONT}`;

/** Words on the map. They start at x and stand on the line y. */
export interface Label {
  /** The city, if it is the name of one. */
  id?: string;
  /** The words. Empty if the label only keeps a place free. */
  n: string;
  x: number;
  y: number;
  font: string;
  col: string;
  /** One of the two cities of the route, or the city where the news starts. */
  end?: boolean;
  /** The box that it fills. */
  b: Box;
}

/** All words of the last drawing. */
export let mapLabels: Label[] = [];
/** The dots of all cities in the last drawing, so that the mouse finds them. */
export let cityDots: [id: string, x: number, y: number][] = [];
/** The panels that cover the map. */
export let mapPanels: Box[] = [];

// ---------- boxes

/** True if two boxes cover each other. */
export const overlap = (a: Box, b: Box): boolean =>
  a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
const hitsAny = (box: Box, others: Box[]): boolean => others.some((other) => overlap(box, other));
const countHits = (box: Box, others: Box[]): number =>
  others.reduce((n, other) => (overlap(box, other) ? n + 1 : n), 0);
const around = (x: number, y: number, half: number): Box => [x - half, y - half, half * 2, half * 2];

/** Area in square pixels that a box shares with the others. */
function sharedArea(box: Box, others: Box[]): number {
  let area = 0;
  for (const other of others) {
    const width = Math.min(box[0] + box[2], other[0] + other[2]) - Math.max(box[0], other[0]);
    const height = Math.min(box[1] + box[3], other[1] + other[3]) - Math.max(box[1], other[1]);
    area += Math.max(0, width) * Math.max(0, height);
  }
  return area;
}

/** Looks where the panels stand now. */
export function measureMapPanels(): void {
  const stage = $('stage').getBoundingClientRect();
  const panels = ['brand', 'ask', 'answer', 'why', 'mode', 'hint', 'journey', 'row', 'card'];
  mapPanels = panels
    .map((id): Box => {
      const panel = $(id).getBoundingClientRect();
      return [panel.left - stage.left - 6, panel.top - stage.top - 4, panel.width + 12, panel.height + 8];
    })
    .filter((box) => box[2] > 12);
  const head = $('head').getBoundingClientRect();
  mapPanels.push([0, 0, head.right - stage.left + 12, head.bottom - stage.top + 8]);
  // The line above the race: how far the satellites have moved, or how many cities have the news.
  if (S.mode === 'trade' && live.R.mode === 'trade' && live.R.sat) {
    mapPanels.push([14, $('journey').getBoundingClientRect().top - stage.top - 46, 370, 40]);
  }
  if (S.mode === 'shock') {
    const line = $('later').getBoundingClientRect();
    mapPanels.push([line.left - stage.left - 6, line.top - stage.top - 4, 180, line.height + 8]);
  }
}

/** What the words have to keep off. */
interface Room {
  /** Panels, the two cities, and words that have their place already. */
  taken: Box[];
  /** The dots of all other cities. */
  dots: Box[];
  /** Small boxes along the routes. Those on the dashed line of light are also in `light`. */
  routes: Box[];
  light: Set<Box>;
  /** Small boxes along the chain of satellites. */
  satellites: Box[];
}

// ---------- everything on this layer

interface Dot {
  city: City;
  x: number;
  y: number;
  /** 0 is a chosen city, 0.5 a city on the route. All others have their tier, 1 to 3. */
  rank: number;
}

/** Draws the cities and finds a place for all words. */
export function drawNames(pen: Pen): void {
  const R = live.R;
  const dots = visibleCities();
  const room: Room = { taken: mapPanels.slice(), dots: [], routes: [], light: new Set(), satellites: [] };
  cityDots = [];
  mapLabels = [];
  for (const { x, y, rank } of dots) {
    if (rank === 0) room.taken.push(around(x, y, 12));
    else room.dots.push(around(x, y, 4));
  }
  if (R.mode === 'trade') {
    keepOffRoutes(R, room);
    for (const note of weatherNotes(R)) placeNote(pen, note, room);
  }
  for (const dot of dots) {
    cityDots.push([dot.city.id, dot.x, dot.y]);
    drawDot(pen, dot);
    placeName(pen, dot, room);
  }
  if (R.mode === 'trade') placeLight(pen, R, room);
  if (R.mode === 'radio') for (const route of R.moving) addBoxes(room.routes, route.P, 1, 5);
  drawSeas(pen, room);
}

/** Adds a box around each visible point. */
function addBoxes(boxes: Box[], points: PathPoint[], lift: number, half: number): void {
  const { x, y, v } = place(trackOf(points), lift);
  for (let i = 0; i < points.length; i++) if (v[i]) boxes.push(around(x[i], y[i], half));
}

/** Adds a box for every 11 pixels of a route, and returns them. */
function followRoute(route: Route, lift: number): Box[] {
  const boxes: Box[] = [];
  let lastX = -99;
  let lastY = -99;
  const { x, y, v } = place(trackOf(route.P), lift);
  for (let i = 0; i < route.P.length; i++) {
    if (!v[i] || Math.hypot(x[i] - lastX, y[i] - lastY) <= 11) continue;
    boxes.push(around(x[i], y[i], 5));
    lastX = x[i];
    lastY = y[i];
  }
  return boxes;
}

function keepOffRoutes(R: TradeResult, room: Room): void {
  const light = followRoute(R.light, 0);
  room.light = new Set(light);
  room.routes.push(...light);
  if (S.actual) room.routes.push(...followRoute(R.best, 1), ...(R.cable ? followRoute(R.cable, 0) : []));
  if (R.wish) room.routes.push(...followRoute(R.wish, 1));
  if (!R.live) return;
  // Only the first chain of satellites counts, so that names stay still when the satellites change.
  R.first ??= R.live;
  addBoxes(room.satellites, R.first.P, 1, 6);
  for (const [lon, lat, alt] of R.first.N.slice(1, -1)) {
    project(lon, lat, alt, sharedSpot);
    if (sharedSpot.v) room.satellites.push([sharedSpot.x - 20, sharedSpot.y - 9, 40, 18]);
  }
}

// ---------- cities

/** The main cities of the radio map. */
const RADIO_CITIES = ['nyc', 'lon', 'chi', 'fra', 'tyo'];

/** The chosen cities, and those that must have a name if there is room at all. */
function importantCities(): { ends: string[]; must: Set<string> } {
  const R = live.R;
  if (S.mode === 'radio') return { ends: [], must: new Set(RADIO_CITIES) };
  // The sentence above the map names the city that gets the news last.
  if (R.mode === 'shock') return { ends: [S.a], must: new Set(R.hits.slice(-1).map((hit) => hit.id)) };
  const must = new Set<string>();
  if (R.mode === 'trade' && S.actual) {
    for (const { from, to, E } of [...R.best.legs, ...(R.cable?.legs ?? [])]) {
      must.add(from).add(to);
      for (const stop of E.stops ?? []) if (typeof stop === 'string') must.add(stop);
    }
  }
  return { ends: [S.a, S.b], must };
}

/** All cities on the screen, the most important ones first, because they choose their places first. */
function visibleCities(): Dot[] {
  const { ends, must } = importantCities();
  const dots: Dot[] = [];
  for (const city of DATA.cities) {
    project(city.lon, city.lat, 0, sharedSpot);
    const { x, y } = sharedSpot;
    if (!sharedSpot.v || x <= -20 || x >= cam.w + 20 || y <= -20 || y >= cam.h + 20) continue;
    let rank = city.tier;
    if (ends.includes(city.id)) rank = 0;
    else if (must.has(city.id)) rank = 0.5;
    if (rank === 0 || !hitsAny(around(x, y, 3), mapPanels)) dots.push({ city, x, y, rank });
  }
  return dots.sort((p, q) => p.rank - q.rank);
}

/** The visitor has chosen this city or points at it. */
const isHot = ({ city, rank }: Dot): boolean => rank === 0 || S.hover === city.id;

/** The round sign of a chosen city, with a server rack in it. */
export function drawChosen(pen: Pen, x: number, y: number): void {
  pen.fillStyle = DARK;
  pen.strokeStyle = '#fff';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.arc(x, y, 10, 0, FULL_CIRCLE);
  pen.fill();
  pen.stroke();
  drawRack(pen, x, y, 10);
}

/** Color of a city that the news hasn't reached. */
export const WAITING = '#9db4c6';

function drawDot(pen: Pen, dot: Dot): void {
  const { city, x, y, rank } = dot;
  if (rank === 0) {
    glow(pen, x, y, 34, '#ffffff');
    drawChosen(pen, x, y);
    return;
  }
  const radius = city.tier === 1 ? 3.2 : 2.4;
  if (S.mode === 'shock') {
    // This city waits for the news: a small empty ring. news.ts lights it up.
    pen.fillStyle = DARK;
    pen.strokeStyle = WAITING;
    pen.lineWidth = 1.3;
    pen.beginPath();
    pen.arc(x, y, isHot(dot) ? 5 : radius + 0.4, 0, FULL_CIRCLE);
    pen.fill();
    pen.stroke();
    return;
  }
  glow(pen, x, y, radius * 4, '#ffffff');
  pen.fillStyle = '#fff';
  pen.beginPath();
  pen.arc(x, y, isHot(dot) ? 5 : radius, 0, FULL_CIRCLE);
  pen.fill();
}

/** A possible place for a name, and the side of the dot on which it stands: -1 is left or above, 1 is right or below. Corners have 0.7. */
interface Side {
  x: number;
  y: number;
  sideX: number;
  sideY: number;
}
/** The eight places around a dot, the best ones first. */
function sidesOf(x: number, y: number, width: number, size: number, gap: number): Side[] {
  const near = gap * 0.8;
  return [
    { x: x + gap, y: y + 5, sideX: 1, sideY: 0 },
    { x: x - gap - width, y: y + 5, sideX: -1, sideY: 0 },
    { x: x - width / 2, y: y - gap - 2, sideX: 0, sideY: -1 },
    { x: x - width / 2, y: y + gap + size - 1, sideX: 0, sideY: 1 },
    { x: x + near, y: y - near, sideX: 0.7, sideY: -0.7 },
    { x: x - near - width, y: y - near, sideX: -0.7, sideY: -0.7 },
    { x: x + near, y: y + near + size * 0.8, sideX: 0.7, sideY: 0.7 },
    { x: x - near - width, y: y + near + size * 0.8, sideX: -0.7, sideY: 0.7 },
  ];
}

/** At the two cities of a route the name stands away from the route, and rather below than above where a tower or an antenna stands. */
function sortAwayFrom(route: Route, sides: Side[], { city, x, y }: Dot): void {
  const atStart = city.id === S.a;
  const p = positionAt(route, route.ms * (atStart ? 0.12 : 0.88));
  const radio = route.legs[atStart ? 0 : route.legs.length - 1].m !== 'fib';
  project(p.lon, p.lat, 0, sharedSpot);
  const dx = sharedSpot.x - x;
  const dy = sharedSpot.y - y;
  const length = Math.hypot(dx, dy) || 1;
  const cost = ({ sideX, sideY }: Side): number => {
    const towardsRoute = (sideX * dx + sideY * dy) / length;
    return towardsRoute + (radio && sideY < 0 ? 0.7 : 0) + (sideX && sideY ? 0.15 : 0);
  };
  sides.sort((u, v) => cost(u) - cost(v));
}

/** A place for a name with the box that it would fill. */
interface Candidate {
  x: number;
  y: number;
  box: Box;
}
/** A city on the route goes without its name if the name would cover more than this, in square pixels. What covers a word counts four times. */
const MOST_COVERED = 260;

/** The first free place. An important name takes the least covered one if none is free. */
function choose(candidates: Candidate[], dot: Dot, room: Room): Candidate | null {
  const { rank } = dot;
  const hot = isHot(dot);
  const free = candidates.find(
    ({ box }) =>
      !hitsAny(box, room.taken) && (hot || !hitsAny(box, room.routes)) && (rank < 2 || hot || !hitsAny(box, room.dots)),
  );
  if (free) return free;
  if (rank >= 1 && !hot) return null;
  let best: Candidate | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const covered = sharedArea(candidate.box, room.taken) * 4 + sharedArea(candidate.box, room.routes);
    if (covered < least) {
      least = covered;
      best = candidate;
    }
  }
  return rank === 0.5 && least > MOST_COVERED ? null : best;
}

/** Below this scale the smallest cities have no name. */
const NAMES_OF_SMALL_CITIES = 260;

function placeName(pen: Pen, dot: Dot, room: Room): void {
  const { city, x, y, rank } = dot;
  const R = live.R;
  const end = rank === 0;
  const large = city.tier === 1;
  const hot = isHot(dot);
  if (rank === 3 && cam.k < NAMES_OF_SMALL_CITIES && !hot) return;
  let size = large ? 13 : 12;
  let weight = large ? 600 : 450;
  if (end) {
    size = 15;
    weight = 700;
  }
  const font = `${weight} ${size}px ${FONT}`;
  pen.font = font;
  const width = pen.measureText(city.n).width;
  const sides = sidesOf(x, y, width, size, end ? 16 : 9);
  if (end && R.mode === 'trade') sortAwayFrom(R.best, sides, dot);
  const candidates = sides
    .map((side): Candidate => ({ x: side.x, y: side.y, box: [side.x - 3, side.y - size, width + 6, size + 5] }))
    .filter(({ box }) => box[0] > 4 && box[0] + box[2] < cam.w - 4 && box[1] > 0 && box[1] + box[3] < cam.h);
  const spot = choose(candidates, dot, room);
  if (!spot) return;
  room.taken.push(spot.box);
  const label: Label = {
    id: city.id,
    n: city.n,
    x: spot.x,
    y: spot.y,
    font,
    col: hot || large ? '#fff' : '#d3e5f3',
    end,
    b: [spot.x - 4, spot.y - size - 2, width + 8, size + 9],
  };
  mapLabels.push(label);
  if (end && R.mode === 'trade' && city.id === S.b) {
    // The arrival time appears here later. An empty label keeps its place free.
    const box = placeArrival(pen, labeledTime(R.best), label, x, y);
    room.taken.push(box);
    mapLabels.push({ n: '', x: 0, y: 0, font, col: '#fff', b: box });
  }
}

/**
 * Finds a place for the arrival time and returns its box. effects.ts writes the time there when the message arrives.
 * There are six places: beyond the name, on its other side, under, above, right and left of the dot.
 */
function placeArrival(pen: Pen, text: string, name: Label, dotX: number, dotY: number): Box {
  pen.font = ARRIVAL_FONT;
  const width = pen.measureText(text).width;
  const nameWidth = name.b[2] - 8;
  const middle = name.x + (nameWidth - width) / 2;
  const beyond = name.y < dotY - 6 ? -19 : 19;
  const boxAt = ([x, y]: number[]): Box => [x - 4, y - 14, width + 8, 18];
  const taken: Box[] = [
    ...mapPanels,
    ...mapLabels.filter((label) => label !== name).map((label) => label.b),
    [name.b[0], name.b[1] + 4, name.b[2], name.b[3] - 8],
    around(dotX, dotY, 11),
  ];
  const places = [
    [middle, name.y + beyond],
    [middle, name.y - beyond],
    [dotX - width / 2, dotY + 33],
    [dotX - width / 2, dotY - 21],
    [dotX + 18, dotY + 5],
    [dotX - 18 - width, dotY + 5],
  ].map(([x, y]) => [Math.max(8, Math.min(cam.w - width - 8, x)), y]);
  const free = places.find((place) => place[1] > 16 && place[1] < cam.h - 6 && !hitsAny(boxAt(place), taken));
  const [x, y] = free ?? places[0];
  const box = boxAt([x, y]);
  live.arrivalLabel = { s: text, x, y, b: box };
  return box;
}

// ---------- what the weather does, written on the link itself

interface WeatherNote {
  route: Route;
  leg: Leg;
  text: string;
  /** The weather blocks the leg. A cross marks the place. */
  blocked: boolean;
}

function longest(legs: Leg[]): Leg | undefined {
  let best: Leg | undefined;
  for (const leg of legs) if (!best || leg.len > best.len) best = leg;
  return best;
}

/** The longest blocked leg of each kind, shortwave that works in the rain, and the radio link that exists only in theory. */
function weatherNotes(R: TradeResult): WeatherNote[] {
  if (S.pick) return [];
  const notes: WeatherNote[] = [];
  if (R.dead && S.actual) {
    const blocked = R.dead.legs.filter((leg) => !works(leg.E, WEATHERS[S.weather]));
    const shortwave = longest(blocked.filter((leg) => leg.m === 'hf'));
    const towers = longest(blocked.filter((leg) => leg.m === 'mw' || leg.E.hy));
    if (shortwave) notes.push({ route: R.dead, leg: shortwave, text: 'storm blocks shortwave', blocked: true });
    if (towers) notes.push({ route: R.dead, leg: towers, text: 'rain blocks the towers', blocked: true });
  }
  if (S.weather === 'rain' && S.actual) {
    const shortwave = longest(R.best.legs.filter((leg) => leg.m === 'hf'));
    if (shortwave) notes.push({ route: R.best, leg: shortwave, text: 'shortwave passes through rain', blocked: false });
  }
  if (R.wish && R.wish.legs[0].m === 'hf') {
    const text = wishBlocked(R.wish) ? 'shortwave, in theory: storm blocks it' : 'shortwave, in theory';
    notes.push({ route: R.wish, leg: R.wish.legs[0], text, blocked: false });
  }
  return notes;
}

/** Shares of a leg at which its words may stand, the middle first. */
const ALONG_LEG = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74];

function placeNote(pen: Pen, { route, leg, text, blocked }: WeatherNote, room: Room): void {
  const font = `600 12.5px ${FONT}`;
  const color = leg.m === 'hf' ? '#ffc997' : '#ff9db8';
  pen.font = font;
  const width = pen.measureText(text).width;
  let best = { cost: Number.POSITIVE_INFINITY, x: 0, y: 0, textX: 0, textY: 0 };
  for (const share of ALONG_LEG) {
    const p = positionAt(route, leg.t0 + leg.ms * share);
    project(p.lon, p.lat, p.alt, sharedSpot);
    if (!sharedSpot.v) continue;
    const { x, y } = sharedSpot;
    if (hitsAny(around(x, y, 9), room.taken)) continue;
    for (const [textX, textY] of [
      [x + 15, y + 4],
      [x - 15 - width, y + 4],
      [x - width / 2, y - 17],
      [x - width / 2, y + 27],
      [x + 8, y - 13],
      [x - 8 - width, y - 13],
      [x + 8, y + 22],
      [x - 8 - width, y + 22],
    ]) {
      if (textX < 8 || textX + width > cam.w - 8 || textY < 16 || textY > cam.h - 10) continue;
      const box: Box = [textX - 5, textY - 14, width + 10, 20];
      if (hitsAny(box, room.taken)) continue;
      const cost = countHits(box, room.routes) + countHits(box, room.satellites) + Math.abs(share - 0.5);
      if (cost < best.cost) best = { cost, x, y, textX, textY };
    }
  }
  if (best.cost === Number.POSITIVE_INFINITY) return;
  // What is blocked must be said. Other words stay away if they would cover a route.
  if (!blocked && best.cost > 6) return;
  const { x, y, textX, textY } = best;
  if (blocked) {
    drawCross(pen, x, y, color);
    room.taken.push(around(x, y, 10));
  }
  room.taken.push([textX - 4, textY - 13, width + 8, 18]);
  mapLabels.push({ n: text, x: textX, y: textY, font, col: color, b: [textX - 4, textY - 14, width + 8, 20] });
}

function drawCross(pen: Pen, x: number, y: number, color: string): void {
  const arm = 3.6;
  pen.globalAlpha = 1;
  pen.fillStyle = DARK;
  pen.strokeStyle = color;
  pen.lineWidth = 1.8;
  pen.beginPath();
  pen.arc(x, y, 9, 0, FULL_CIRCLE);
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.moveTo(x - arm, y - arm);
  pen.lineTo(x + arm, y + arm);
  pen.moveTo(x + arm, y - arm);
  pen.lineTo(x - arm, y + arm);
  pen.stroke();
}

// ---------- what the white dashed line is

const ALONG_LIGHT = [...ALONG_LEG, 0.18, 0.82, 0.3, 0.7, 0.22, 0.78];

/** Average distance in pixels from the line of light to the other two routes. */
function gapBesideLight({ light, cable, best }: TradeResult): number {
  let sum = 0;
  for (const share of [0.25, 0.5, 0.75]) {
    const p = positionAt(light, light.ms * share);
    project(p.lon, p.lat, 0, sharedSpot);
    const { x, y } = sharedSpot;
    sum += Math.min(1e9, cable ? distanceTo(cable, 0, x, y) : 1e9, distanceTo(best, 1, x, y)) / 3;
  }
  return sum;
}
function distanceTo(route: Route, lift: number, x: number, y: number): number {
  let nearest = Number.POSITIVE_INFINITY;
  const spots = place(trackOf(route.P), lift);
  for (let i = 0; i < route.P.length; i++) {
    if (spots.v[i]) nearest = Math.min(nearest, Math.hypot(spots.x[i] - x, spots.y[i] - y));
  }
  return nearest;
}

/** A name stands only where its own line is the nearest one. */
function lightIsNearest(x: number, y: number, room: Room): boolean {
  let own = 1e9;
  let other = 1e9;
  for (const boxes of [room.routes, room.satellites]) {
    for (const box of boxes) {
      const distance = Math.hypot(box[0] + box[2] / 2 - x, box[1] + box[3] / 2 - y);
      if (room.light.has(box)) own = Math.min(own, distance);
      else other = Math.min(other, distance);
    }
  }
  return own < other;
}

/** Writes "light limit" beside the dashed line. There are no words when the cable or the towers lie on top of it. */
function placeLight(pen: Pen, R: TradeResult, room: Room): void {
  if (S.actual && gapBesideLight(R) < 6) return;
  const text = 'light limit';
  const font = `italic 400 12.5px ${FONT}`;
  pen.font = font;
  const width = pen.measureText(text).width;
  const isFree = (x: number, y: number): boolean => {
    if (x <= 6 || x + width >= cam.w - 6) return false;
    const box: Box = [x - 3, y - 12, width + 6, 16];
    if (hitsAny(box, room.taken) || hitsAny(box, room.dots)) return false;
    if (hitsAny(box, room.routes) || hitsAny(box, room.satellites)) return false;
    return lightIsNearest(x + width / 2, y - 4, room);
  };
  for (const share of ALONG_LIGHT) {
    const p = positionAt(R.light, R.light.ms * share);
    project(p.lon, p.lat, 0, sharedSpot);
    if (!sharedSpot.v) continue;
    const right = sharedSpot.x + 9;
    const left = sharedSpot.x - width - 9;
    const above = sharedSpot.y - 8;
    const below = sharedSpot.y + 18;
    const spot = [
      [right, above],
      [left, above],
      [right, below],
      [left, below],
    ].find(([x, y]) => isFree(x, y));
    if (!spot) continue;
    const [x, y] = spot;
    room.taken.push([x, y - 12, width, 16]);
    mapLabels.push({ n: text, x, y, font, col: 'rgba(255,255,255,.82)', b: [x - 3, y - 13, width + 6, 18] });
    return;
  }
}

// ---------- seas

interface Sea {
  name: string;
  lon: number;
  lat: number;
  /** Latitude on the globe, if it differs. The flat map ends farther south. */
  globeLat?: number;
  /** On the globe this place is not used while the middle of the view lies near this longitude, because both sides of the ocean are in view then. */
  notNear?: number;
}
/** Where the name of a sea may stand. */
const SEAS: Sea[] = [
  { name: 'Atlantic Ocean', lon: -38, lat: 31 },
  { name: 'Pacific Ocean', lon: -138, lat: 23 },
  { name: 'Pacific Ocean', lon: 165, lat: 21, notNear: -170 },
  { name: 'Pacific Ocean', lon: -125, lat: -15 },
  { name: 'Atlantic Ocean', lon: -45, lat: 22 },
  { name: 'Indian Ocean', lon: 78, lat: -20 },
  { name: 'Southern Atlantic', lon: -18, lat: -28 },
  { name: 'Southern Atlantic', lon: -13, lat: -20 },
  { name: 'Arctic Ocean', lon: -4, lat: 71, globeLat: 80 },
];
/** Above this scale a sea is larger than the screen. */
const SEAS_UP_TO = 1500;

/** Writes the names of the seas, in italic as on a chart. Each name stands once per 420 pixels, at the first place with free water around it. */
function drawSeas(pen: Pen, room: Room): void {
  if (cam.k >= SEAS_UP_TO) return;
  const onGlobe = cam.m > 0.5;
  const size = Math.max(12, Math.min(19, cam.k / 26));
  const written: Record<string, number[]> = {};
  pen.textAlign = 'center';
  pen.fillStyle = 'rgba(160,212,240,.42)';
  pen.font = `italic 400 ${size}px ${FONT}`;
  // Older Safari knows no letter spacing. The names are only narrower there.
  if ('letterSpacing' in pen) pen.letterSpacing = '2px';
  for (const { name, lon, lat, globeLat, notNear } of SEAS) {
    if (onGlobe && notNear !== undefined && Math.abs(wrapLongitude(cam.lon - notNear)) < 65) continue;
    project(lon, onGlobe ? (globeLat ?? lat) : lat, 0, sharedSpot);
    if (!sharedSpot.v) continue;
    const { x, y } = sharedSpot;
    if (written[name]?.some((other) => Math.abs(other - x) < 420)) continue;
    const width = pen.measureText(name).width + 24;
    if (x - width / 2 < 0 || x + width / 2 > cam.w) continue;
    // Near the edge of the globe the water is too narrow for a name.
    if (onGlobe && Math.hypot(x - cam.cx + cam.k * cam.ox, y - cam.cy - cam.k * cam.oy) > cam.k * 0.8) continue;
    const box: Box = [x - width / 2, y - size, width, size * 1.4];
    if (hitsAny(box, room.taken) || hitsAny(box, room.dots)) continue;
    if (hitsAny(box, room.routes) || hitsAny(box, room.satellites)) continue;
    pen.fillText(name, x, y);
    written[name] ??= [];
    written[name].push(x);
  }
  if ('letterSpacing' in pen) pen.letterSpacing = '0px';
}
