// Decides where the camera looks: at a route, at a part of the world or at the whole Earth. It also flies there.
import { angleBetween, RAD, vectorOf, wrapLongitude } from '../model/geometry.ts';
import { city, pointOf } from '../model/routes.ts';
import type { Point } from '../types.ts';
import { sharedSpot } from '../ui/canvas.ts';
import { $, calm, wide } from '../ui/dom.ts';
import { wake } from '../ui/frames.ts';
import { live, type Region, S, type ShockResult } from '../ui/state.ts';
import { type Aim, cam, equalEarthX, equalEarthY, project } from './projection.ts';

/** A point that has to be in the picture. The points of a route have this form too. */
interface MapPoint {
  lon: number;
  lat: number;
  /** Height in Earth radii. */
  alt: number;
}
const onGround = ([lon, lat]: Point): MapPoint => ({ lon, lat, alt: 0 });

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

// ---------- the room on the stage

/** The part of the stage that no panel covers, in pixels. */
interface Room {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Its middle. */
  cx: number;
  cy: number;
}
/** On a phone held sideways the lower panel stands in the right corner. */
const isSideways = (): boolean => $('foot').offsetWidth < cam.w * 0.7;
/** With `beside` false it's the room above the lower panel, also where that one stands in the corner. */
function freeRoom(beside = isSideways()): Room {
  const foot = $('foot');
  const card = wide.matches ? $('card').offsetWidth : 0;
  const left = 44;
  const right = cam.w - card - (beside ? foot.offsetWidth : 0) - 44;
  // There the sentence above the map is wide, so the time over a city needs more room below it.
  const top = $('head').offsetHeight + (isSideways() ? 48 : 34);
  const bottom = cam.h - (beside ? 0 : foot.offsetHeight) - 34;
  return { left, top, width: right - left, height: bottom - top, cx: (left + right) / 2, cy: (top + bottom) / 2 };
}

/** The edges of a picture in Earth radii, y counted downward. */
interface Edges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** The edges around all visible points when the camera looks at this longitude and latitude. It borrows the camera and puts it back. */
function edgesOf(points: MapPoint[], lon: number, lat: number, m: number, r: number): Edges {
  const before = { ...cam };
  Object.assign(cam, { lon, lat, m, r, k: 1, ox: 0, oy: 0, cx: 0, cy: 0 });
  const edges = { left: 1e9, right: -1e9, top: 1e9, bottom: -1e9 };
  for (const point of points) {
    project(point.lon, point.lat, point.alt, sharedSpot);
    if (!sharedSpot.v) continue;
    edges.left = Math.min(edges.left, sharedSpot.x);
    edges.right = Math.max(edges.right, sharedSpot.x);
    edges.top = Math.min(edges.top, sharedSpot.y);
    edges.bottom = Math.max(edges.bottom, sharedSpot.y);
  }
  Object.assign(cam, before);
  return edges;
}

/** Pixels per Earth radius at which the edges fill the room. */
function scaleFor(edges: Edges, room: Room, largest: number): number {
  const acrossWidth = room.width / Math.max(0.02, edges.right - edges.left);
  const acrossHeight = room.height / Math.max(0.02, edges.bottom - edges.top);
  return Math.min(acrossWidth, acrossHeight, largest);
}

// ---------- the view that shows all points

/** The latitude in degrees that lies at height y on the flat map. The projection has no formula for the way back, so it halves the range 30 times. */
function latitudeAt(y: number, lowest = -90, highest = 90): number {
  let low = lowest;
  let high = highest;
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (equalEarthY(middle * RAD) < y) low = middle;
    else high = middle;
  }
  return low;
}

function fitMap(points: MapPoint[], room: Room, largest: number): Aim {
  // The longitudes count on past 180 degrees, so that a route over the Pacific stays in one piece.
  let lon = points[0].lon;
  let west = lon;
  let east = lon;
  let south = 90;
  let north = -90;
  for (const point of points) {
    lon += wrapLongitude(point.lon - lon);
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, point.lat);
    north = Math.max(north, point.lat);
  }
  if (east - west > 300) {
    west = -170;
    east = 190;
  }
  const middleLon = wrapLongitude((west + east) / 2);
  const middleLat = (south + north) / 2;
  const edges = edgesOf(points, middleLon, middleLat, 0, 0);
  const k = scaleFor(edges, room, largest) * 0.93;
  const middleY = -(edges.top + edges.bottom) / 2 + equalEarthY(middleLat * RAD);
  return {
    lon: middleLon,
    lat: latitudeAt(middleY, -80, 80),
    k: Math.max(k, Math.min(cam.w / 5.6, k * 1.06)),
    ox: 0,
    oy: 0,
    cx: room.cx,
    cy: room.cy,
    r: 0,
  };
}

function fitGlobe(points: MapPoint[], room: Room, largest: number, tilt: number): Aim {
  const sum = [0, 0, 0];
  for (const point of points) {
    const [x, y, z] = vectorOf(point.lon, point.lat);
    sum[0] += x;
    sum[1] += y;
    sum[2] += z;
  }
  const middle: Point = [Math.atan2(sum[1], sum[0]) / RAD, Math.atan2(sum[2], Math.hypot(sum[0], sum[1])) / RAD];
  let farthest = 0;
  for (const point of points) farthest = Math.max(farthest, angleBetween(middle, [point.lon, point.lat]) / RAD);
  // The camera looks from the south, so that heights show. Longer routes get a stronger tilt.
  const lean = tilt + (S.mode === 'trade' ? 26 * clamp((farthest - 6) / 9, 0, 1) : 0);
  const lat = Math.max(-60, middle[1] - clamp(lean, 0, 72 - farthest));
  const aim: Aim = { lon: middle[0], lat, k: 0, ox: 0, oy: 0, cx: room.cx, cy: room.cy, r: 0 };
  let best = -1;
  // Turn the globe a little when that shows the route larger.
  for (let degrees = -45; degrees <= 45; degrees += 5) {
    const r = degrees * RAD;
    const edges = edgesOf(points, aim.lon, aim.lat, 1, r);
    const k = scaleFor(edges, room, largest) * 0.92;
    const value = k * (1 - Math.abs(degrees) * 0.004);
    if (value <= best) continue;
    best = value;
    aim.k = k;
    aim.r = r;
    aim.ox = (edges.left + edges.right) / 2;
    aim.oy = -(edges.top + edges.bottom) / 2;
  }
  aim.k = Math.max(aim.k, Math.min(room.width * 0.5, room.height * 0.62));
  return aim;
}

/** Routes shorter than this may fill the picture at a larger scale, in km. */
const SHORT_ROUTE = 200;

/** The view that shows all points inside the free part of the stage. */
function fit(points: MapPoint[], tilt = 22): Aim {
  const room = freeRoom();
  const R = live.R;
  const short = S.mode === 'trade' && R.mode === 'trade' && R.light.len < SHORT_ROUTE;
  const largest = Math.max(room.width, room.height) * (short ? 11 : 5.6);
  return S.view ? fitGlobe(points, room, largest, tilt) : fitMap(points, room, largest);
}

// ---------- the views to choose from

/** A box around everything that stands in an element. The element itself can be wider than its words. */
function contentBox(element: Element): DOMRect {
  const content = document.createRange();
  content.selectNodeContents(element);
  return content.getBoundingClientRect();
}
/** Room around the globe in pixels, and above it where antennas stand. */
const AROUND_GLOBE = 12;
const FOR_ANTENNAS = 30;
/** In the lowest windows it goes behind the words, but doesn't get smaller than this. */
const SMALLEST_GLOBE = 60;
/** The search tries a place for the middle of the globe every so many pixels. */
const SEARCH_STEP = 6;

/** The largest globe between the words in the upper left corner and the panel in the lower right one. If two are nearly as large, it takes the one nearer to the middle. */
function globeBetweenPanels(): Pick<Aim, 'cx' | 'cy' | 'k'> {
  const stage = $('stage').getBoundingClientRect();
  const words = [...$('head').children].map(contentBox).filter(({ width }) => width > 0);
  const below = [contentBox($('later')), $('foot').getBoundingClientRect()].filter(({ width }) => width > 0);
  const above = S.mode === 'radio' ? FOR_ANTENNAS : AROUND_GLOBE;
  const roomAt = (cx: number, cy: number): number => {
    const x = cx + stage.left;
    const y = cy + stage.top;
    const distanceTo = ({ left, right, top, bottom }: DOMRect): number =>
      Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
    return Math.min(
      Math.min(cy, ...words.map(distanceTo)) - above,
      Math.min(cx, cam.w - cx, cam.h - cy, ...below.map(distanceTo)) - AROUND_GLOBE,
    );
  };
  let best = { cx: cam.w / 2, cy: cam.h / 2, k: 0 };
  let highest = Number.NEGATIVE_INFINITY;
  for (let cx = 0; cx <= cam.w; cx += SEARCH_STEP) {
    for (let cy = 0; cy <= cam.h; cy += SEARCH_STEP) {
      const k = Math.max(SMALLEST_GLOBE, roomAt(cx, cy));
      const value = k - Math.abs(cx - cam.w / 2) * 0.05;
      if (value <= highest) continue;
      highest = value;
      best = { cx, cy, k };
    }
  }
  return best;
}

/** The scale at which the whole flat map fits into the room. */
function scaleOfMap({ width, height }: Room): number {
  // On wide screens the flat map may slide a little under the card, where only the Pacific is.
  const underCard = wide.matches ? 1.12 : 1;
  return Math.min((width * underCard) / 5.45, height / 2.35);
}

/** The view of the whole Earth. */
export function wholeEarth(): Aim {
  if (S.view) {
    if (isSideways()) return { r: 0, lon: cam.lon, lat: 24, ox: 0, oy: 0, ...globeBetweenPanels() };
    const { width, height, cx, cy } = freeRoom();
    return { r: 0, lon: cam.lon, lat: 24, k: Math.min(width * 0.47, height * 0.56), ox: 0, oy: 0, cx, cy };
  }
  // On a phone held sideways the map stands beside the lower panel or above it, wherever it's larger.
  const [room] = [freeRoom(), freeRoom(false)].sort((p, q) => scaleOfMap(q) - scaleOfMap(p));
  const k = scaleOfMap(room);
  return { r: 0, lon: 12, lat: 8, k, ox: 0, oy: 0, cx: Math.max(room.cx, room.left + k * 2.72), cy: room.cy };
}

/** Points at the edges of each part of the world. */
const REGIONS: Record<Exclude<Region, 'world'>, Point[]> = {
  us: [
    [-119, 33.5],
    [-123, 48.5],
    [-79, 44.5],
    [-74, 40.4],
    [-77.5, 38.6],
    [-88.5, 41.5],
  ],
  eu: [
    [-4.5, 40],
    [18.5, 59.6],
    [9.2, 45],
    [-1, 51.8],
    [13, 50],
  ],
  asia: [
    [140, 36],
    [104, 1],
    [114, 22],
    [121, 31.5],
  ],
};

/** The two cities and every third point of each way between them. */
function routePoints(): MapPoint[] {
  const points: MapPoint[] = [];
  const R = live.R;
  if (R.mode === 'trade') {
    for (const route of [R.light, R.best, R.cable, R.live]) {
      if (!route) continue;
      for (let i = 0; i < route.P.length; i += 3) points.push(route.P[i]);
    }
  }
  points.push(onGround(pointOf(S.a)), onGround(pointOf(S.b)));
  return points;
}

/** The globe from the north, where most radio links are. */
function radioGlobe(): Aim {
  const aim = { ...wholeEarth(), lon: -78, lat: 58 };
  if (isSideways()) return aim;
  if (wide.matches) return { ...aim, k: aim.k * 0.94, cy: aim.cy + 22 };
  if (cam.w > 500) return { ...aim, k: aim.k * 0.9, cy: aim.cy + 18 };
  // The antennas near the upper edge stay below the sentence.
  return { ...aim, k: aim.k * 0.92, cy: aim.cy + 10 };
}

/** Where the camera belongs for the choice of the visitor. */
export function target(): Aim {
  if (S.mode === 'trade') return fit(routePoints());
  if (S.mode === 'radio' && S.region !== 'world') return fit(REGIONS[S.region].map(onGround), 10);
  if (!S.view) return wholeEarth();
  if (S.mode === 'radio') return radioGlobe();
  const { lon, lat } = city[S.a];
  return { ...wholeEarth(), lon, lat: lat * 0.5 };
}

// ---------- the turn of the globe to the cities that still wait for the news

export interface Turn {
  /** Time on the clock in ms. */
  at: number;
  /** Where the globe looks then. */
  lon: number;
  lat: number;
}
/** A city this far from the middle of the view, in radians, can still be seen well. It's 80 degrees. */
const WELL_SEEN = 1.4;
/** The far view doesn't look from farther north or south than this, in degrees. */
const HIGHEST_VIEW = 25;

/** One side of the globe can't show all cities. This finds the other view, and the moment to turn there that hides the fewest arrivals. */
export function turnOf({ hits }: ShockResult): Turn {
  const { lon: nearLon, lat: nearLat } = target();
  const seenFrom = (lon: number, lat: number): boolean[] =>
    hits.map(({ id }) => angleBetween([lon, lat], pointOf(id)) < WELL_SEEN);
  const near = seenFrom(nearLon, nearLat);
  // The far view looks at the middle of all cities that the near one can't show.
  const [x, y, z] = hits
    .filter((_, i) => !near[i])
    .map(({ id }) => vectorOf(...pointOf(id)))
    .reduce((sum, point) => [sum[0] + point[0], sum[1] + point[1], sum[2] + point[2]], [0, 0, 0]);
  const lon = Math.atan2(y, x) / RAD;
  const lat = clamp(Math.atan2(z, Math.hypot(x, y)) / RAD, -HIGHEST_VIEW, HIGHEST_VIEW);
  const far = seenFrom(lon, lat);
  // The list starts with the nearest city in time. Before the turn the near view shows the arrivals, after it the far one.
  let hidden = far.filter((seen) => !seen).length;
  let fewest = hidden;
  let at = 0;
  hits.forEach((_, i) => {
    hidden += Number(!near[i]) - Number(!far[i]);
    if (hidden > fewest) return;
    fewest = hidden;
    at = hits[Math.min(i + 1, hits.length - 1)].r.ms;
  });
  return { at, lon, lat };
}

// ---------- the flight

/** Starts a flight. With reduced motion it's over at once. */
export function flyTo(to: Aim, ms = 1500): void {
  const distance = Math.hypot(wrapLongitude(to.lon - cam.lon), to.lat - cam.lat);
  live.flight = {
    from: { ...cam },
    to: { m: S.view, ...to },
    t: 0,
    ms: calm ? 1 : ms,
    dip: Math.min(0.55, distance / 260),
  };
  wake();
}
export const flyToTarget = (ms?: number): void => flyTo(target(), ms);

/** Slow at the start and at the end. */
const ease = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Moves the camera on by `dt` ms. It runs for every frame of a flight and makes no new objects. */
export function stepFlight(dt: number): void {
  const flight = live.flight;
  if (!flight) return;
  const { from, to } = flight;
  flight.t = Math.min(1, flight.t + dt / flight.ms);
  const e = ease(flight.t);
  cam.lon = wrapLongitude(from.lon + wrapLongitude(to.lon - from.lon) * e);
  cam.lat = from.lat + (to.lat - from.lat) * e;
  cam.ox = from.ox + (to.ox - from.ox) * e;
  cam.oy = from.oy + (to.oy - from.oy) * e;
  cam.cx = from.cx + (to.cx - from.cx) * e;
  cam.cy = from.cy + (to.cy - from.cy) * e;
  cam.m = from.m + (to.m - from.m) * e;
  cam.r = from.r + (to.r - from.r) * e;
  // The scale grows by the same share in each moment, so the zoom looks even.
  const logFrom = Math.log(from.k);
  const logScale = logFrom + (Math.log(to.k) - logFrom) * e;
  cam.k = Math.exp(logScale) * (1 - flight.dip * Math.sin(Math.PI * e));
  if (flight.t >= 1) live.flight = null;
  live.dirty = true;
}

/** From a pixel of the stage to longitude and latitude, or null beside the Earth. */
export function unproject(x: number, y: number): Point | null {
  const right = (x - cam.cx) / cam.k + cam.ox * cam.m;
  const up = -(y - cam.cy) / cam.k + cam.oy * cam.m;
  if (cam.m <= 0.5) {
    const lat = latitudeAt(up + equalEarthY(cam.lat * RAD));
    return [wrapLongitude(cam.lon + right / equalEarthX(1, lat * RAD) / RAD), lat];
  }
  const cosR = Math.cos(cam.r);
  const sinR = Math.sin(cam.r);
  const a = right * cosR + up * sinR;
  const b = -right * sinR + up * cosR;
  const square = a * a + b * b;
  if (square > 1) return null;
  const c = Math.sqrt(1 - square);
  const lat0 = cam.lat * RAD;
  const lon = cam.lon + Math.atan2(a, c * Math.cos(lat0) - b * Math.sin(lat0)) / RAD;
  return [wrapLongitude(lon), Math.asin(c * Math.sin(lat0) + b * Math.cos(lat0)) / RAD];
}
