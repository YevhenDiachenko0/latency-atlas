// The side view of the race: each way as a cross-section with land, sea, towers, bounces and the seabed.
// Heights are not to scale. Only the time axis is.

import { relief } from '../../map/earth.ts';
import { drawMast, drawRack, drawSatellite, drawTower } from '../../map/icons.ts';
import { IN_THEORY, NO_DASH } from '../../map/lines.ts';
import { MEDIA, positionAt, WEATHERS } from '../../model/routes.ts';
import { capital, formatTime, labelBefore, printedMs, valueAndUnit } from '../../text/format.ts';
import { mixedInWords } from '../../text/links.ts';
import type { Leg, Route } from '../../types.ts';
import type { Pen } from '../canvas.ts';
import { strokeLine } from '../canvas.ts';
import { FONT } from '../dom.ts';
import { wake } from '../frames.ts';
import { S } from '../state.ts';
import {
  blockedBy,
  type CableLane,
  type LightLane,
  laneName,
  niceStep,
  type Race,
  type RadioLane,
  type SatelliteLane,
  strokeCurve,
  type WayLane,
  xAt,
} from './layout.ts';

/** The ground has one sample for every STEP pixels. */
const STEP = 1.5;
/** One sample of a cross-section: place on the canvas, and whether it is land. */
interface Sample {
  x: number;
  y: number;
  land: boolean;
}

// ---------- parts that several lanes share
const LANE_FONT = `500 13px ${FONT}`;
const TITLE_COLOR = '#e6f2fb';
function title(pen: Pen, text: string, x: number, y: number): void {
  pen.font = LANE_FONT;
  pen.fillStyle = TITLE_COLOR;
  pen.fillText(text, x, y);
}
/** The time at the end of a lane. It starts at `from` or further right. */
function drawTime(pen: Pen, race: Race, lane: WayLane, y: number, from = 0): void {
  const x = Math.max(from, xAt(race, lane.r.ms) + 10);
  const [number, unit] = valueAndUnit(printedMs(lane.r));
  const label = labelBefore(lane.r);
  pen.textAlign = 'left';
  pen.fillStyle = lane.dead ? '#7f9bb1' : '#fff';
  pen.font = `600 17px ${FONT}`;
  pen.fillText(number, x, y);
  const { width } = pen.measureText(number);
  pen.font = `450 13px ${FONT}`;
  pen.fillStyle = '#b7d0e2';
  pen.fillText(unit, x + width + 4, y);
  if (label) pen.fillText(label.trim(), x, y - 17);
}
/** Fills a box with a color that changes from top to bottom. */
function fillFade(pen: Pen, x: number, y: number, w: number, h: number, top: string, bottom: string): void {
  const fade = pen.createLinearGradient(0, y, 0, y + h);
  fade.addColorStop(0, top);
  fade.addColorStop(1, bottom);
  pen.fillStyle = fade;
  pen.fillRect(x, y, w, h);
}
/** Text in the middle of a dark plate. */
function drawPlate(pen: Pen, text: string, x: number, y: number, color: string): void {
  const { width } = pen.measureText(text);
  pen.fillStyle = 'rgba(6,26,48,.72)';
  pen.beginPath();
  pen.roundRect(x - width / 2 - 7, y - 14, width + 14, 20, 5);
  pen.fill();
  centeredText(pen, text, x, y + 1, color);
}
function centeredText(pen: Pen, text: string, x: number, y: number, color: string): void {
  pen.fillStyle = color;
  pen.textAlign = 'center';
  pen.fillText(text, x, y);
  pen.textAlign = 'left';
}

/** Samples along a route from its start to its end. */
function samples(race: Race, r: Route, heightAt: (lon: number, lat: number, land: boolean) => number): Sample[] {
  const list: Sample[] = [];
  const end = xAt(race, r.ms);
  for (let x = race.left; x <= end; x += STEP) {
    const { lon, lat } = positionAt(r, ((x - race.left) / (end - race.left)) * r.ms);
    const land = relief.land(lon, lat);
    list.push({ x, y: heightAt(lon, lat, land), land });
  }
  return list;
}
/** The value of the profile that is nearest to x. Undefined if the lane has no width. */
function profileAt(race: Race, lane: WayLane, x: number): number | undefined {
  const i = Math.round((x - race.left) / STEP);
  return lane.profile[Math.max(0, Math.min(lane.profile.length - 1, i))];
}

/** The numbers on the time axis with a line down through all lanes. */
export function drawScale(pen: Pen, race: Race): void {
  const step = niceStep(race.longest);
  pen.font = `450 13px ${FONT}`;
  pen.fillStyle = '#9fc0d8';
  pen.strokeStyle = 'rgba(143,211,255,.13)';
  pen.lineWidth = 1;
  for (let t = 0; t <= race.longest * 1.001; t += step) {
    const x = xAt(race, t);
    pen.textAlign = t ? 'center' : 'left';
    // On a phone only every second line has a number.
    if (!race.small || Math.round(t / step) % 2 === 0) pen.fillText(scaleText(race, t), x, 15);
    strokeLine(pen, x, 22, x, race.h);
  }
  pen.textAlign = 'left';
}
function scaleText(race: Race, t: number): string {
  if (t === 0) return '0';
  return race.longest < 1 ? `${Math.round(t * 1000)} µs` : `${Number(t.toFixed(2))} ms`;
}

// ---------- light and satellites
const lightY = (lane: LightLane): number => lane.y + 22;

function drawLight(pen: Pen, race: Race, lane: LightLane): void {
  const y = lightY(lane);
  const text = 'Light limit, shortest path';
  pen.strokeStyle = '#fff';
  pen.lineWidth = 2;
  pen.globalAlpha = 0.9;
  pen.setLineDash(IN_THEORY);
  strokeLine(pen, race.left, y, xAt(race, lane.r.ms), y);
  pen.setLineDash(NO_DASH);
  pen.globalAlpha = 1;
  title(pen, text, race.left, y - 8);
  drawTime(pen, race, lane, y + 7, race.left + pen.measureText(text).width + 12);
}

/** The way up and the way down as a share of the time, drawn for about 700 km each. */
const climbShare = (lane: SatelliteLane): number => Math.min(0.24, 700 / lane.r.len);
const satelliteTop = (lane: SatelliteLane): number => lane.y + 27;
const satelliteGround = (lane: SatelliteLane): number => lane.y + lane.h - 6;

function satelliteY(lane: SatelliteLane, t: number): number {
  const share = t / lane.r.ms;
  const climb = climbShare(lane);
  const top = satelliteTop(lane);
  const ground = satelliteGround(lane);
  if (share < climb) return ground - ((ground - top) * share) / climb;
  if (share > 1 - climb) return ground - ((ground - top) * (1 - share)) / climb;
  return top;
}
function drawSatellites(pen: Pen, race: Race, lane: SatelliteLane): void {
  const { ms, len } = lane.r;
  const climb = climbShare(lane);
  const top = satelliteTop(lane);
  const ground = satelliteGround(lane);
  title(
    pen,
    race.small ? 'Laser satellites (simulated)' : 'Laser satellites (simulated), travel time only',
    race.left,
    lane.y + 15,
  );
  pen.strokeStyle = MEDIA.sat.c;
  pen.lineWidth = 1.6;
  pen.beginPath();
  pen.moveTo(race.left, ground);
  pen.lineTo(xAt(race, ms * climb), top);
  pen.lineTo(xAt(race, ms * (1 - climb)), top);
  pen.lineTo(xAt(race, ms), ground);
  pen.setLineDash(IN_THEORY);
  pen.stroke();
  pen.setLineDash(NO_DASH);
  const n = Math.max(1, Math.round((len * (1 - 2 * climb)) / 1900));
  for (let i = 0; i <= n; i++) drawSatellite(pen, xAt(race, ms * (climb + ((1 - 2 * climb) * i) / n)), top, 12);
  drawTime(pen, race, lane, ground);
}

// ---------- radio: towers and shortwave over land and sea
const airTop = (lane: RadioLane): number => lane.y + 26;
const seaLevel = (lane: RadioLane): number => lane.y + lane.h - 14;
const groundAt = (race: Race, lane: RadioLane, x: number): number => profileAt(race, lane, x) ?? seaLevel(lane);

/** Height of the message: along the tower tops, in the cable, or bouncing between ground and ionosphere. */
function radioY(race: Race, lane: RadioLane, t: number): number {
  const { li, f } = positionAt(lane.r, t);
  const leg = lane.r.legs[li];
  if (leg.m === 'mw') return groundAt(race, lane, xAt(race, t)) - 23;
  if (leg.m === 'fib') return groundAt(race, lane, xAt(race, t)) + 6;
  const start = groundAt(race, lane, xAt(race, leg.t0) + 5);
  const end = groundAt(race, lane, xAt(race, leg.t1) - 5);
  const ground = start * (1 - f) + end * f;
  const bounce = Math.abs(Math.sin(Math.PI * ((f * leg.hops) % 1)));
  return ground - 4 - (ground - 4 - (airTop(lane) + 9)) * Math.min(1, bounce ** 0.62);
}

const timeOf = (legs: Leg[]): number => legs.reduce((sum, leg) => sum + leg.ms, 0);
const mediumName = (leg: Leg): string => MEDIA[leg.m].n.toLowerCase();
function radioTitle(race: Race, lane: RadioLane): string {
  const { legs, ms } = lane.r;
  if (lane.k === 'wish') return `${laneName(lane)}, in theory${lane.dead ? `: ${blockedBy(lane)}` : ''}`;
  if (lane.dead) return `Radio path: ${blockedBy(lane)}`;
  const cable = legs.filter((leg) => leg.m === 'fib');
  const radio = legs.filter((leg) => leg.m !== 'fib');
  const used = [...new Set(radio.map(mediumName))];
  if (!used.length) return mixedInWords(legs.find((leg) => leg.E.hy)?.E);
  if (timeOf(cable) > ms * 0.5) {
    if (race.small) {
      const short = used.map((name) => name.replace(/microwave | radio/g, ''));
      return `Mostly cable, with ${short.join(' and ')}`;
    }
    return `Mostly cable, with ${used.join(' and ')} for ${formatTime(timeOf(radio))}`;
  }
  if (!cable.length) return `By ${used.join(', then ')}`;
  const way = legs
    .map((leg) => (leg.m === 'fib' ? 'cable' : mediumName(leg)))
    .filter((name, i, names) => name !== names[i - 1])
    .join(', then ');
  return capital(way);
}

/** How many samples each point of the land is away from the sea. The ends of the lane do not count as shore. */
function samplesFromShore(ground: Sample[]): Float32Array {
  const n = ground.length;
  const distance = new Float32Array(n);
  let steps = 99;
  for (let i = 0; i < n; i++) {
    steps = ground[i].land ? steps + 1 : 0;
    distance[i] = steps;
  }
  steps = 99;
  for (let i = n - 1; i >= 0; i--) {
    steps = ground[i].land ? steps + 1 : 0;
    distance[i] = Math.min(distance[i], steps);
  }
  return distance;
}
/** Lets the land rise from the shore instead of standing as a wall. */
function softenShores(ground: Sample[], sea: number): void {
  const distance = samplesFromShore(ground);
  const heights = ground.map(({ y, land }, i) => (land ? (sea - y) * Math.min(1, Math.sqrt(distance[i] / 14)) : 0));
  ground.forEach((sample, i) => {
    if (sample.land) sample.y = sea - meanAround(heights, i, 3);
  });
}
/** Mean of the values from i - reach to i + reach, as far as they exist. */
function meanAround(values: number[], i: number, reach: number): number {
  const last = Math.min(values.length - 1, i + reach);
  let sum = 0;
  let count = 0;
  for (let j = Math.max(0, i - reach); j <= last; j++) {
    sum += values[j];
    count++;
  }
  return sum / count;
}

function drawGround(pen: Pen, race: Race, lane: RadioLane): void {
  const sea = seaLevel(lane);
  const bottom = sea + 20;
  const right = xAt(race, lane.r.ms);
  const ground = samples(race, lane.r, (lon, lat, land) =>
    land ? sea - 3 - Math.min(17, Math.sqrt(Math.max(0, relief.meters(lon, lat))) * 0.36) : sea,
  );
  softenShores(ground, sea);
  lane.profile = ground.map((sample) => sample.y);
  pen.fillStyle = '#1f6d93';
  pen.fillRect(race.left, sea, right - race.left, 20);
  pen.fillStyle = '#48697f';
  pen.beginPath();
  let onLand = false;
  for (const { x, y, land } of ground) {
    if (land && !onLand) pen.moveTo(x, bottom);
    if (land) pen.lineTo(x, y);
    else if (onLand) pen.lineTo(x, bottom);
    onLand = land;
  }
  if (onLand) pen.lineTo(right, bottom);
  pen.fill();
}

const IONOSPHERE_TEXT = 'upper layer of the ionosphere, about 300 km up';
function drawShortwave(pen: Pen, race: Race, lane: RadioLane, leg: Leg, x0: number, x1: number): void {
  const { r } = lane;
  const top = airTop(lane);
  const right = xAt(race, r.ms);
  const timeAt = (x: number): number => ((x - race.left) / (right - race.left)) * r.ms;
  fillFade(pen, x0, top, x1 - x0, 20, 'rgba(255,184,119,.62)', 'rgba(255,184,119,0)');
  pen.strokeStyle = MEDIA.hf.c;
  pen.lineWidth = 2;
  if (lane.k === 'wish') pen.setLineDash(IN_THEORY);
  strokeCurve(pen, x0, x1, 1, (x) => radioY(race, lane, timeAt(x)));
  pen.setLineDash(NO_DASH);
  drawMast(pen, x0 + 5, groundAt(race, lane, x0 + 5), 22);
  drawMast(pen, x1 - 5, groundAt(race, lane, x1 - 5), 22);
  const hop = (x1 - x0) / leg.hops;
  pen.font = `450 13px ${FONT}`;
  if (hop > pen.measureText(IONOSPHERE_TEXT).width + 40)
    drawPlate(pen, IONOSPHERE_TEXT, x0 + hop / 2, top + 27, '#ffe3c6');
  if (leg.hops > 1 && hop > 90) {
    const { lon, lat } = positionAt(r, leg.t0 + leg.ms / leg.hops);
    const text = relief.land(lon, lat) ? 'bounces off the ground' : 'bounces off the sea';
    pen.font = `450 12px ${FONT}`;
    centeredText(pen, text, x0 + hop, seaLevel(lane) + 10, '#ffe3c6');
  }
}
/** Towers at least 15 pixels apart, joined by the beam. */
function drawTowers(pen: Pen, race: Race, lane: RadioLane, leg: Leg, x0: number, x1: number): void {
  const hop = (x1 - x0) / leg.hops;
  const each = Math.max(1, Math.ceil(15 / hop));
  const n = Math.max(1, Math.floor(leg.hops / each));
  const towers = Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / n;
    return { x, y: groundAt(race, lane, x) };
  });
  pen.strokeStyle = MEDIA.mw.c;
  pen.lineWidth = 1.6;
  pen.beginPath();
  pen.moveTo(towers[0].x, towers[0].y - 23);
  for (const { x, y } of towers.slice(1)) pen.lineTo(x, y - 23);
  if (lane.k === 'wish') pen.setLineDash(IN_THEORY);
  pen.stroke();
  pen.setLineDash(NO_DASH);
  for (const { x, y } of towers) drawTower(pen, x, y, 24);
}
function drawBuriedCable(pen: Pen, race: Race, lane: RadioLane, leg: Leg, x0: number, x1: number): void {
  pen.strokeStyle = MEDIA.fib.c;
  pen.lineWidth = leg.E.hy ? 4.4 : 2;
  strokeCurve(pen, x0, x1, 2, (x) => groundAt(race, lane, x) + 6);
  if (!leg.E.hy) return;
  pen.strokeStyle = MEDIA.mw.c;
  pen.lineWidth = 1.8;
  pen.stroke();
}

function drawRadio(pen: Pen, race: Race, lane: RadioLane): void {
  const top = airTop(lane);
  const left = race.left;
  const right = xAt(race, lane.r.ms);
  pen.globalAlpha = lane.dead ? 0.6 : 1;
  title(pen, radioTitle(race, lane), left, lane.y + 16);
  pen.save();
  pen.beginPath();
  pen.roundRect(left, top, right - left, lane.h - 28, 4);
  pen.clip();
  fillFade(pen, left, top, right - left, lane.h, '#0d2f4d', '#123e60');
  drawGround(pen, race, lane);
  for (const leg of lane.r.legs) {
    const x0 = xAt(race, leg.t0);
    const x1 = xAt(race, leg.t1);
    if (leg.m === 'hf') drawShortwave(pen, race, lane, leg, x0, x1);
    else if (leg.m === 'mw') drawTowers(pen, race, lane, leg, x0, x1);
    else drawBuriedCable(pen, race, lane, leg, x0, x1);
  }
  pen.restore();
  drawRack(pen, left + 1, groundAt(race, lane, left) - 1, 17);
  drawRack(pen, right - 1, groundAt(race, lane, right) - 1, 17);
  pen.globalAlpha = 1;
  drawTime(pen, race, lane, seaLevel(lane) + 2);
}

// ---------- cable on the seabed
const cableSea = (lane: CableLane): number => lane.y + 40;
const cableBottom = (lane: CableLane): number => lane.y + lane.h - 12;

/** The ground under the cable: land a little above the sea, the seabed down to about 7,000 m. */
function seabed(race: Race, lane: CableLane): Sample[] {
  const sea = cableSea(lane);
  const depth = cableBottom(lane) - sea - 8;
  const raw = samples(race, lane.r, (lon, lat, land) => {
    const meters = relief.meters(lon, lat);
    if (land) return sea - 2 - Math.min(13, Math.sqrt(Math.max(0, meters)) * 0.28);
    return sea + 5 + Math.sqrt(Math.max(0, -meters) / 7000) * depth;
  });
  const heights = raw.map((sample) => sample.y);
  return raw.map(({ x, land }, i) => ({ x, y: meanAround(heights, i, 2), land }));
}
/** On land the cable lies under the ground, at sea on top of it. */
const cableHeight = ({ y, land }: Sample): number => (land ? y + 5 : y - 1);

function drawSea(pen: Pen, race: Race, lane: CableLane, ground: Sample[]): void {
  const sea = cableSea(lane);
  const left = race.left;
  const right = xAt(race, lane.r.ms);
  const bottom = lane.y + lane.h;
  fillFade(pen, left, lane.y + 24, right - left, 18, '#0d2f4d', '#123e60');
  fillFade(pen, left, sea, right - left, cableBottom(lane) - sea + 10, '#1f7aa3', '#0b2f50');
  pen.fillStyle = '#3d5d74';
  pen.beginPath();
  pen.moveTo(left, bottom);
  for (const { x, y } of ground) pen.lineTo(x, y);
  pen.lineTo(right, bottom);
  pen.fill();
  // The surface of the water.
  pen.strokeStyle = 'rgba(210,240,255,.7)';
  pen.lineWidth = 1;
  pen.beginPath();
  let atSea = false;
  for (const { x, land } of ground) {
    if (!land && atSea) pen.lineTo(x, sea);
    else if (!land) pen.moveTo(x, sea);
    atSea = !land;
  }
  pen.stroke();
}
/** The cable with a white dot for each repeater, about 75 km apart and at least 16 pixels. */
function drawCableLine(pen: Pen, race: Race, lane: CableLane, ground: Sample[]): void {
  pen.strokeStyle = MEDIA.fib.c;
  pen.lineWidth = 6;
  pen.globalAlpha = 0.25;
  pen.beginPath();
  ground.forEach((sample, i) => {
    if (i) pen.lineTo(sample.x, cableHeight(sample));
    else pen.moveTo(sample.x, cableHeight(sample));
  });
  pen.stroke();
  pen.globalAlpha = 1;
  pen.lineWidth = 2.2;
  pen.stroke();
  pen.fillStyle = '#fff';
  const spacing = Math.max(16, ((xAt(race, lane.r.ms) - race.left) * 75) / lane.r.len);
  let next = race.left + spacing;
  for (const sample of ground) {
    if (sample.land || sample.x < next) continue;
    pen.beginPath();
    pen.arc(sample.x, cableHeight(sample), 1.7, 0, 7);
    pen.fill();
    next = sample.x + spacing;
  }
}
/** A square where the cable leaves the sea or enters it. */
function drawLandings(pen: Pen, race: Race, lane: CableLane, ground: Sample[]): void {
  const sea = cableSea(lane);
  const right = xAt(race, lane.r.ms);
  pen.fillStyle = '#071d33';
  pen.strokeStyle = MEDIA.fib.c;
  pen.lineWidth = 1.6;
  for (let i = 1; i < ground.length; i++) {
    const { x, land } = ground[i];
    if (land === ground[i - 1].land || x - race.left <= 6 || right - x <= 6) continue;
    pen.beginPath();
    pen.rect(x - 4, sea - 9, 8, 8);
    pen.fill();
    pen.stroke();
  }
}
/** Writes the greatest depth under its place, if the sea is deep and the lane is long. */
function drawDepth(pen: Pen, race: Race, lane: CableLane, ground: Sample[]): void {
  const right = xAt(race, lane.r.ms);
  const deepest = Math.max(0, ...lane.r.P.map((p) => -relief.meters(p.lon, p.lat)));
  if (deepest <= 900 || right - race.left <= 300) return;
  const lowest = ground.reduce((low, sample) => (sample.y > low.y ? sample : low));
  const x = Math.max(race.left + 70, Math.min(right - 70, lowest.x));
  pen.font = `450 12px ${FONT}`;
  centeredText(pen, `${(deepest / 1000).toFixed(1)} km deep`, x, lane.y + lane.h - 5, '#dff1fc');
}
function drawCable(pen: Pen, race: Race, lane: CableLane): void {
  const left = race.left;
  const right = xAt(race, lane.r.ms);
  title(pen, 'By cable', left, lane.y + 17);
  const ground = seabed(race, lane);
  lane.profile = ground.map(cableHeight);
  pen.save();
  pen.beginPath();
  pen.roundRect(left, lane.y + 24, right - left, lane.h - 26, 4);
  pen.clip();
  drawSea(pen, race, lane, ground);
  drawCableLine(pen, race, lane, ground);
  pen.restore();
  drawLandings(pen, race, lane, ground);
  drawDepth(pen, race, lane, ground);
  drawRack(pen, left + 1, ground[0].y - 2, 17);
  drawRack(pen, right - 1, ground[ground.length - 1].y - 2, 17);
  drawTime(pen, race, lane, cableBottom(lane) - 6);
}

// ---------- for race.ts
export function drawSideLane(pen: Pen, race: Race, lane: WayLane): void {
  if (lane.k === 'light') drawLight(pen, race, lane);
  else if (lane.k === 'sat') drawSatellites(pen, race, lane);
  else if (lane.k === 'glass') drawCable(pen, race, lane);
  else drawRadio(pen, race, lane);
}
/** Height of the message at time t. */
export function sideHeight(race: Race, lane: WayLane, t: number): number {
  if (lane.k === 'light') return lightY(lane);
  if (lane.k === 'sat') return satelliteY(lane, t);
  if (lane.k === 'glass') return profileAt(race, lane, xAt(race, t)) ?? cableSea(lane);
  return radioY(race, lane, t);
}

const AURORA = ['#ff5c8a', '#cfc2ff', '#ffb877'];
/** What stops the radio, moving over the lane: rain on the towers, and aurora over shortwave. */
export function drawBadWeather(pen: Pen, race: Race, lane: RadioLane, now: number): void {
  wake();
  const weather = WEATHERS[S.weather];
  const { legs } = lane.r;
  const top = airTop(lane);
  if (!weather.mw)
    for (const leg of legs)
      if (leg.m === 'mw') drawRain(pen, xAt(race, leg.t0), xAt(race, leg.t1), top, seaLevel(lane), now);
  if (!weather.hf)
    for (const leg of legs) if (leg.m === 'hf') drawAurora(pen, xAt(race, leg.t0), xAt(race, leg.t1), top, now);
}
function drawRain(pen: Pen, x0: number, x1: number, top: number, sea: number, now: number): void {
  pen.strokeStyle = 'rgba(200,230,255,.8)';
  pen.lineWidth = 1;
  pen.beginPath();
  for (let i = 0; i < (x1 - x0) / 5; i++) {
    const fallen = (now / 500 + i * 0.37) % 1;
    const x = x0 + ((i * 5.3) % (x1 - x0));
    const y = top + fallen * (sea - top - 6);
    pen.moveTo(x, y);
    pen.lineTo(x - 2, y + 7);
  }
  pen.stroke();
}
function drawAurora(pen: Pen, x0: number, x1: number, top: number, now: number): void {
  pen.globalAlpha = 0.5;
  pen.lineWidth = 2;
  for (let i = 0; i < AURORA.length; i++) {
    pen.strokeStyle = AURORA[i];
    pen.beginPath();
    for (let x = x0; x <= x1; x += 5) {
      const wave = Math.sin(x * 0.07 + now / 240 + i * 2) * Math.sin(x * 0.023 + now / 700);
      const y = top + 8 + i * 4 + 5 * wave;
      if (x === x0) pen.moveTo(x, y);
      else pen.lineTo(x, y);
    }
    pen.stroke();
  }
  pen.globalAlpha = 1;
}
