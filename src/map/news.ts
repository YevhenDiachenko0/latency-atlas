// News that spreads from one city to all others: it runs along the links, and each city waits as an empty ring until it arrives.
// A dashed ring runs ahead of it at the speed of light. Nobody is faster than that ring.

import { EARTH_RADIUS, LIGHT, RAD } from '../model/geometry.ts';
import { city, MEDIA } from '../model/routes.ts';
import type { LinkLeg, Medium } from '../types.ts';
import { edgedText, fillCircle, glow, type Pen, sharedSpot, strokeCircle } from '../ui/canvas.ts';
import { FONT } from '../ui/dom.ts';
import { type Box, type Hit, live, S, type ShockResult } from '../ui/state.ts';
import { crossesMapEdge } from './lines.ts';
import { cityDots, drawChosen, type Label, mapLabels, mapPanels, overlap, WAITING } from './names.ts';
import { cam, project } from './projection.ts';
import { outOfSight, place, trackOf } from './tracks.ts';

// ---------- which links the news uses

interface Spread {
  /** Every link that the news uses, once for each direction, the first one to start first. */
  legs: LinkLeg[];
  hits: Map<string, Hit>;
}
const spreads = new WeakMap<ShockResult, Spread>();
function spreadOf(R: ShockResult): Spread {
  let spread = spreads.get(R);
  if (!spread) {
    const legs = new Map<number, LinkLeg>();
    for (const { r } of R.hits) {
      for (const leg of r.legs) {
        const key = leg.E.i * 2 + Number(leg.rev);
        const known = legs.get(key);
        if (!known || leg.t0 < known.t0) legs.set(key, leg);
      }
    }
    spread = {
      legs: [...legs.values()].sort((p, q) => p.t0 - q.t0),
      hits: new Map(R.hits.map((hit) => [hit.id, hit])),
    };
    spreads.set(R, spread);
  }
  return spread;
}

/** The name of a city is dim until the news arrives. */
export function nameColor(R: ShockResult, { id, col }: Label): string {
  const hit = id && spreadOf(R).hits.get(id);
  if (!hit) return col;
  return hit.r.ms > S.t ? WAITING : '#fff';
}

// ---------- light

/** The flat map ends at these latitudes, in radians. */
const SOUTH_END = -1.1;
const NORTH_END = 1.46;
/** The ring of light has this many dashes on a small globe. */
const DASHES = 96;

/** Moves sharedSpot to the point at this angle from the city, seen from the center of the Earth. False if it's out of sight. */
function pointOnRing(lon: number, lat: number, angle: number, bearing: number): boolean {
  const sinLat = Math.sin(lat * RAD);
  const cosLat = Math.cos(lat * RAD);
  const sinAngle = Math.sin(angle);
  const cosAngle = Math.cos(angle);
  const y = Math.asin(sinLat * cosAngle + cosLat * sinAngle * Math.cos(bearing));
  const x = lon * RAD + Math.atan2(Math.sin(bearing) * sinAngle * cosLat, cosAngle - sinLat * Math.sin(y));
  project(x / RAD, y / RAD, 0, sharedSpot);
  return sharedSpot.v > 0 && (cam.m >= 0.5 || (y > SOUTH_END && y < NORTH_END));
}

/** Draws the ring that light has reached. It's dashed like everything that exists only in theory. The dashes grow with the ring, so they don't crawl along it. */
function drawRing(pen: Pen, lon: number, lat: number, angle: number): void {
  const count = DASHES * 2 ** Math.max(0, Math.round(Math.log2(cam.k / 300)));
  const step = (2 * Math.PI) / count;
  pen.strokeStyle = MEDIA.light.c;
  pen.globalAlpha = 0.85;
  pen.lineWidth = 1.5;
  pen.beginPath();
  for (let i = 0; i < count; i++) {
    if (!pointOnRing(lon, lat, angle, i * step)) continue;
    const { x, y, d } = sharedSpot;
    if (!pointOnRing(lon, lat, angle, (i + 0.45) * step) || crossesMapEdge(d)) continue;
    pen.moveTo(x, y);
    pen.lineTo(sharedSpot.x, sharedSpot.y);
  }
  pen.stroke();
  pen.globalAlpha = 1;
}

const RING_NAME = 'speed of light';
/** Where the name stands: the share of the ring, beside it or above and below it, and since when. It starts in the southeast. */
let spot = { at: 0.38, beside: true, since: 0 };
/** Places along the ring that it can take. */
const PLACES = 60;
/** A new place should stay free while light runs on this far, in three steps of 6 ms. */
const AHEAD = [6, 12, 18].map((ms) => (ms * LIGHT) / EARTH_RADIUS);
/** The name fades in at a new place, in ms. */
const FADE = 350;

type Place = [x: number, y: number];
/** Writes the name outside the ring. It moves along with the ring until something is in the way, and then takes the nearest place that stays free for a while. */
function nameRing(pen: Pen, lon: number, lat: number, angle: number, now: number): void {
  pen.font = `italic 500 14px ${FONT}`;
  pen.textAlign = 'left';
  const { width } = pen.measureText(RING_NAME);
  const taken: Box[] = [...mapLabels.map((label) => label.b), ...mapPanels];
  // The middle of the ring: this city, or the opposite side of the Earth once the ring gets smaller again.
  if (angle < Math.PI / 2) project(lon, lat, 0, sharedSpot);
  else project(lon + 180, -lat, 0, sharedSpot);
  const middleX = sharedSpot.x;
  const middleY = sharedSpot.y;
  const placeAt = (at: number, beside: boolean, ahead: number): Place | null => {
    if (!pointOnRing(lon, lat, angle + ahead, at * 2 * Math.PI)) return null;
    let left = sharedSpot.x - width / 2;
    let y = sharedSpot.y + (sharedSpot.y > middleY ? 22 : -12);
    if (beside) {
      left = sharedSpot.x > middleX ? sharedSpot.x + 11 : sharedSpot.x - 11 - width;
      y = sharedSpot.y + 5;
    }
    if (left < 8 || left + width > cam.w - 8 || y < 20 || y > cam.h - 20) return null;
    const box: Box = [left - 4, y - 14, width + 8, 20];
    if (taken.some((other) => overlap(box, other))) return null;
    // The ring itself must not run through the name.
    for (let i = 0; i < DASHES; i++) {
      if (!pointOnRing(lon, lat, angle + ahead, (i / DASHES) * 2 * Math.PI)) continue;
      if (overlap(box, [sharedSpot.x - 2, sharedSpot.y - 2, 4, 4])) return null;
    }
    return [left, y];
  };
  const findSpot = (): typeof spot | null => {
    let best: typeof spot | null = null;
    // A place that is free for less than the first step would only flicker.
    let longest = 0;
    for (let i = 0; i < PLACES * 2; i++) {
      // Both kinds of a place, then the next place, by turns in both directions: 0, 1, -1, 2, -2 and so on.
      const n = i >> 1;
      const at = (spot.at + (n % 2 ? n + 1 : -n) / 2 / PLACES + 1) % 1;
      const beside = i % 2 === 0;
      if (!placeAt(at, beside, 0)) continue;
      const blocked = AHEAD.findIndex((ahead) => !placeAt(at, beside, ahead));
      if (blocked < 0) return { at, beside, since: now };
      if (blocked <= longest) continue;
      longest = blocked;
      best = { at, beside, since: now };
    }
    return best;
  };
  if (!placeAt(spot.at, spot.beside, 0)) {
    // While the globe turns, all words move, so the name waits for the end of the turn.
    const next = live.flight ? null : findSpot();
    spot = next ?? { ...spot, since: now };
  }
  const place = placeAt(spot.at, spot.beside, 0);
  if (!place) return;
  pen.globalAlpha = S.play ? Math.min(1, (now - spot.since) / FADE) : 1;
  edgedText(pen, RING_NAME, ...place, '#fff');
  pen.globalAlpha = 1;
}

// ---------- the news on its way

/** Heads of the news in this frame: x, y and color. */
const heads: [x: number, y: number, color: string][] = [];

/** Adds the part of a link that the news has passed to the path of the pen, and its head to the list. */
function addPassed(pen: Pen, { E, rev, m, ms, t0, t1 }: LinkLeg): void {
  const track = trackOf(E.pts);
  if (outOfSight(track)) return;
  const { x, y, v, d } = place(track, 0);
  const last = E.pts.length - 1;
  const share = Math.min(1, (S.t - t0) / ms);
  /** Share of the link up to this point, in the direction of the news. */
  const shareAt = (i: number): number => (rev ? 1 - E.cum[i] / E.geo : E.cum[i] / E.geo);
  const back = rev ? 1 : -1;
  let i = rev ? last : 0;
  let joined = false;
  let penX = 0;
  let penY = 0;
  for (let left = last; left >= 0 && shareAt(i) <= share; left--, i -= back) {
    const goesOn = joined && v[i] === 1 && !(cam.m < 1 && Math.abs(d[i] - d[i + back]) > Math.PI);
    joined = v[i] === 1;
    // The points lie close together. One for every two pixels is enough.
    if (!joined || (goesOn && left > 0 && Math.abs(x[i] - penX) + Math.abs(y[i] - penY) < 2)) continue;
    penX = x[i];
    penY = y[i];
    if (goesOn) pen.lineTo(penX, penY);
    else pen.moveTo(penX, penY);
  }
  // The head is between the last point that the news has passed and the next one.
  if (S.t >= t1 || !joined || !v[i] || (cam.m < 1 && Math.abs(d[i] - d[i + back]) > Math.PI)) return;
  const before = i + back;
  const part = (share - shareAt(before)) / (shareAt(i) - shareAt(before));
  const headX = x[before] + (x[i] - x[before]) * part;
  const headY = y[before] + (y[i] - y[before]) * part;
  pen.lineTo(headX, headY);
  heads.push([headX, headY, MEDIA[m].c]);
}

/** Cable lies at the bottom, then towers, then shortwave. */
const ORDER: Medium[] = ['fib', 'mw', 'hf'];
function drawSpread(pen: Pen, legs: LinkLeg[]): void {
  heads.length = 0;
  pen.lineWidth = 1.7;
  for (const medium of ORDER) {
    pen.beginPath();
    for (const leg of legs) {
      if (leg.t0 >= S.t) break;
      if (leg.m === medium) addPassed(pen, leg);
    }
    pen.strokeStyle = MEDIA[medium].c;
    pen.globalAlpha = 0.75;
    pen.stroke();
  }
  pen.globalAlpha = 1;
  for (const [x, y, color] of heads) {
    glow(pen, x, y, 9, color);
    pen.fillStyle = '#fff';
    fillCircle(pen, x, y, 1.8);
  }
}

// ---------- cities

/** A city lights up when the news arrives: a flash and one ring at first, then a quiet light. */
function drawArrival(pen: Pen, x: number, y: number, { r, kind }: Hit, T: number): void {
  const color = MEDIA[kind].c;
  const share = Math.min(1, (S.t - r.ms) / (T * 0.1));
  glow(pen, x, y, 11 + 14 * (1 - share) ** 2, color);
  pen.fillStyle = color;
  fillCircle(pen, x, y, 4.2);
  pen.fillStyle = '#fff';
  fillCircle(pen, x, y, 1.8);
  if (share === 1) return;
  pen.globalAlpha = 1 - share;
  pen.strokeStyle = color;
  pen.lineWidth = 2;
  strokeCircle(pen, x, y, 5 + 24 * share);
  pen.globalAlpha = 1;
}

/** Draws light, the news on its way, and the cities that have it. */
export function drawNews(pen: Pen, R: ShockResult, now: number): void {
  const { legs, hits } = spreadOf(R);
  const { lon, lat } = city[S.a];
  const angle = (S.t * LIGHT) / EARTH_RADIUS;
  if (angle > 0 && angle < Math.PI) drawRing(pen, lon, lat, angle);
  drawSpread(pen, legs);
  for (const [id, x, y] of cityDots) {
    const hit = hits.get(id);
    if (hit && hit.r.ms <= S.t) drawArrival(pen, x, y, hit, R.T);
    // The lines start in the middle of this city, so its sign has to lie above them.
    if (id === S.a) drawChosen(pen, x, y);
  }
  if (angle > 0.1 && angle < 3) nameRing(pen, lon, lat, angle, now);
}
