// The race at the lower edge of the map: every way from one city to the other as a lane, or one time axis for news that spreads.
// drawRace() draws the lanes when something changes. drawRaceMessages() draws the moving dots for every frame on a canvas above them.

import { MEDIA, positionAt } from '../model/routes.ts';
import {
  fillCircle,
  glow,
  type Pen,
  raceCanvas,
  raceMessagesCanvas,
  raceMessagesPen,
  racePen,
  strokeLine,
} from './canvas.ts';
import { $ } from './dom.ts';
import { wake } from './frames.ts';
import { planRace, type Race, roomForSideView, type WayLane, xAt, xInLane } from './race/layout.ts';
import { axisY, drawNews } from './race/news.ts';
import { drawBadWeather, drawScale, drawSideLane, sideHeight } from './race/side.ts';
import { drawSimpleLane, simpleHeight } from './race/simple.ts';
import { live, S } from './state.ts';

/** The race as it is drawn now. Null in the mode radio, which has none. */
export let currentRace: Race | null = null;

/** Tells the style sheet how high the panels at the lower edge are. */
function measureFoot(): void {
  $('hero').style.setProperty('--fh', `${$('foot').offsetHeight}px`);
}
/** The button that switches between the two views. */
function labelButton({ deep, mode, w }: Race): void {
  const [more, less] = mode === 'shock' ? ['More names', 'Fewer names'] : ['Side view', 'Simple view'];
  $('more').textContent = deep ? less : more;
  $('more').setAttribute('aria-expanded', String(deep));
  $('more').hidden = !roomForSideView(w);
  $('journey').classList.toggle('deep', deep);
}
function sizeCanvases({ w, h }: Race): void {
  for (const canvas of [raceCanvas, raceMessagesCanvas]) {
    canvas.width = w * live.dpr;
    canvas.height = h * live.dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  $('jbox').style.height = `${h}px`;
  measureFoot();
}
function clear(pen: Pen, { w, h }: Race): void {
  pen.setTransform(live.dpr, 0, 0, live.dpr, 0, 0);
  pen.clearRect(0, 0, w, h);
}

/** Plans the race anew and draws all that stands still. */
export function drawRace(): void {
  const { R } = live;
  if (R.mode !== 'trade' && R.mode !== 'shock') {
    currentRace = null;
    measureFoot();
    return;
  }
  const race = planRace(R, $('jbox').clientWidth);
  currentRace = race;
  labelButton(race);
  sizeCanvases(race);
  const pen = racePen;
  clear(pen, race);
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  if (race.deep) drawScale(pen, race);
  for (const lane of race.lanes) {
    if (lane.k === 'hits') {
      if (R.mode === 'shock') drawNews(pen, race, lane, R.hits);
    } else if (race.deep) drawSideLane(pen, race, lane);
    else drawSimpleLane(pen, race, lane);
  }
  // The moving layer is empty now.
  wake();
}

// ---------- the moving layer
/** The tail of a message has this many pieces. */
const TAIL = 22;

/** The color of the message of a lane at time t. On a mix of radio and cable it has the color of radio. */
function colorAt(lane: WayLane, t: number): string {
  if (lane.k === 'light' || lane.k === 'sat') return MEDIA[lane.k].c;
  const leg = lane.r.legs[positionAt(lane.r, t).li];
  return MEDIA[leg.E.hy ? 'mw' : leg.m].c;
}
/** The message of one lane: a bright dot with a fading tail. */
function drawMessage(pen: Pen, race: Race, lane: WayLane): void {
  const { deep } = race;
  const heightAt = deep ? sideHeight : simpleHeight;
  const head = Math.min(S.t, lane.r.ms);
  const span = (deep ? race.longest : lane.r.ms) * 0.07;
  let started = false;
  let x = 0;
  let y = 0;
  for (let i = 0; i <= TAIL; i++) {
    const t = head - span * (1 - i / TAIL);
    if (t < 0) continue;
    const nextX = xInLane(race, lane, t);
    const nextY = heightAt(race, lane, t);
    if (started) {
      pen.globalAlpha = (i / TAIL) ** 2;
      pen.strokeStyle = colorAt(lane, t);
      pen.lineWidth = 1 + ((deep ? 4 : 2.5) * i) / TAIL;
      strokeLine(pen, x, y, nextX, nextY);
    }
    started = true;
    x = nextX;
    y = nextY;
  }
  // The tail ends at the head, so x and y are its place now.
  pen.globalAlpha = 1;
  glow(pen, x, y, deep ? 15 : 11, colorAt(lane, head));
  pen.fillStyle = '#fff';
  pen.beginPath();
  pen.arc(x, y, deep ? 3.8 : 3, 0, 7);
  pen.fill();
}
/** A bright dot for every city that the news has reached, with a glow at first. */
function drawArrivals(pen: Pen, race: Race, y: number): void {
  if (live.R.mode !== 'shock') return;
  for (const { r, kind } of live.R.hits) {
    // The list starts with the nearest city in time.
    if (r.ms > S.t) return;
    const x = xAt(race, r.ms);
    const fresh = 1 - (S.t - r.ms) / (race.longest * 0.1);
    if (fresh > 0) {
      pen.globalAlpha = fresh;
      glow(pen, x, y, 13, MEDIA[kind].c);
      pen.globalAlpha = 1;
    }
    pen.fillStyle = MEDIA[kind].c;
    fillCircle(pen, x, y, 3.5);
  }
}

/** Draws one frame. */
export function drawRaceMessages(): void {
  const race = currentRace;
  if (!race) return;
  const pen = raceMessagesPen;
  clear(pen, race);
  if (S.t <= race.longest && (race.deep || race.mode === 'shock')) {
    const x = xAt(race, S.t);
    pen.strokeStyle = 'rgba(255,255,255,.4)';
    pen.lineWidth = 1;
    strokeLine(pen, x, race.deep ? 22 : 0, x, race.h);
  }
  const now = performance.now();
  for (const lane of race.lanes) {
    if (lane.k === 'hits') drawArrivals(pen, race, axisY(lane));
    else if (!lane.dead) drawMessage(pen, race, lane);
    else if (race.deep && lane.k === 'air') drawBadWeather(pen, race, lane, now);
  }
}
