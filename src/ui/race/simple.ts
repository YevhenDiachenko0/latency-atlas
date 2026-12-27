// The simple view of the race: one thin line for each way, with its name on the left and its time on the right.

import { drawMast, drawSatellite, drawTower } from '../../map/icons.ts';
import { MEDIA, positionAt } from '../../model/routes.ts';
import { formatTime, isApproximate, labelBefore, printedMs, valueAndUnit } from '../../text/format.ts';
import type { Leg } from '../../types.ts';
import type { Pen } from '../canvas.ts';
import { strokeLine } from '../canvas.ts';
import { FONT } from '../dom.ts';
import { live, S } from '../state.ts';
import {
  blockedBy,
  type CableLane,
  laneName,
  type Race,
  type RadioLane,
  type SatelliteLane,
  strokeCurve,
  type WayLane,
  xInLane,
} from './layout.ts';

const middleOf = (race: Race, lane: WayLane): number => lane.y + (race.stack ? 25 : lane.h / 2);

/** Height of the message at time t. */
export function simpleHeight(race: Race, lane: WayLane, t: number): number {
  const y = middleOf(race, lane);
  if (lane.k !== 'air' && lane.k !== 'wish') return y;
  const { li, f } = positionAt(lane.r, t);
  const leg = lane.r.legs[li];
  if (leg.m === 'mw') return y - 6;
  if (leg.m === 'fib') return y + 3;
  return y + 3 - 11 * Math.abs(Math.sin(Math.PI * ((f * leg.hops) % 1))) ** 0.7;
}

/** Satellites on their line, at most nine and never closer than 50 pixels. */
function drawSatelliteLine(pen: Pen, race: Race, lane: SatelliteLane, right: number): void {
  const y = middleOf(race, lane);
  const length = right - race.left;
  pen.strokeStyle = MEDIA.sat.c;
  strokeLine(pen, race.left, y, right, y);
  const chain = live.R.mode === 'trade' ? live.R.live : null;
  const n = Math.max(1, Math.min(9, chain ? chain.sats : 5, Math.floor(length / 50)));
  for (let i = 0; i < n; i++) drawSatellite(pen, race.left + (length * (i + 0.5)) / n, y, 8);
}

/** The path of a message by radio between two places, as a curve with the bounces of shortwave. */
function strokePath(pen: Pen, race: Race, lane: RadioLane, x0: number, x1: number): void {
  const right = xInLane(race, lane, lane.r.ms);
  const timeAt = (x: number): number => ((x - race.left) / (right - race.left)) * lane.r.ms;
  strokeCurve(pen, x0, x1, 1, (x) => simpleHeight(race, lane, timeAt(x)));
}
function drawLeg(pen: Pen, race: Race, lane: RadioLane | CableLane, leg: Leg): void {
  const y = middleOf(race, lane);
  const x0 = xInLane(race, lane, leg.t0);
  const x1 = xInLane(race, lane, leg.t1);
  pen.strokeStyle = MEDIA[leg.m].c;
  pen.lineWidth = 1.8;
  if (lane.k === 'wish') {
    pen.lineWidth = 1.4;
    pen.setLineDash([2, 4]);
    strokePath(pen, race, lane, x0, x1);
    pen.setLineDash([]);
  } else if (lane.k === 'air' && leg.m === 'hf') {
    strokePath(pen, race, lane, x0, x1);
    drawMast(pen, x0 + 3, y + 7, 13);
    drawMast(pen, x1 - 3, y + 7, 13);
  } else if (leg.m === 'mw') {
    const n = Math.max(1, Math.min(leg.hops, Math.floor((x1 - x0) / 13)));
    pen.lineWidth = 1.2;
    strokeLine(pen, x0, y - 6, x1, y - 6);
    for (let i = 0; i <= n; i++) drawTower(pen, x0 + ((x1 - x0) * i) / n, y + 7, 13);
  } else {
    const cableY = lane.k === 'air' ? y + 3 : y;
    strokeLine(pen, x0, cableY, x1, cableY);
    if (!leg.E.hy) return;
    pen.strokeStyle = MEDIA.mw.c;
    pen.setLineDash([6, 9]);
    pen.stroke();
    pen.setLineDash([]);
  }
}
function drawLine(pen: Pen, race: Race, lane: WayLane, right: number): void {
  pen.lineWidth = 1.6;
  if (lane.k === 'light') {
    const y = middleOf(race, lane);
    pen.strokeStyle = '#fff';
    pen.setLineDash([1.5, 5]);
    strokeLine(pen, race.left, y, right, y);
    pen.setLineDash([]);
  } else if (lane.k === 'sat') drawSatelliteLine(pen, race, lane, right);
  else for (const leg of lane.r.legs) drawLeg(pen, race, lane, leg);
}

/** How much longer the fastest route takes in this weather, as text. Empty if it's under 0.05 ms or if there is no room. */
function weatherCost(race: Race, lane: WayLane): string {
  const { R } = live;
  if (R.mode !== 'trade' || race.small || lane.r !== R.best || !S.radio || S.weather === 'clear') return '';
  const { best, clear } = R;
  const cost = best.ms - clear.ms;
  if (cost <= 0.05) return '';
  if (cost < 0.995) return `  +${formatTime(cost)}`;
  // As many decimals as the time itself. If the time in clear weather is an upper limit, the difference is rounded down.
  const decimals = best.ms < 9.995 ? 2 : 1;
  const roundDown = clear.lim && !isApproximate(clear) && !isApproximate(best);
  const shown = roundDown ? Math.floor(cost * 10 ** decimals + 1e-6) / 10 ** decimals : cost;
  return `  +${shown.toFixed(decimals)}`;
}

type TextPart = [text: string, font: string, color: string];
const SOFT_FONT = `450 13px ${FONT}`;
const SOFT_COLOR = '#b7d0e2';
/** The words before the time. Where the name of the lane has no room for "simulated", the time of the satellites says it. */
function labelOf(race: Race, lane: WayLane): string {
  if (lane.k === 'sat' && race.small) return 'simulated ';
  return lane.k === 'sat' || lane.k === 'wish' ? 'in theory ' : labelBefore(lane.r);
}
/** The text on the right: the time and what the weather costs, or why no message arrives. */
function timeParts(race: Race, lane: WayLane): TextPart[] {
  if (lane.dead && (lane.k === 'air' || lane.k === 'wish')) return [[blockedBy(lane), SOFT_FONT, SOFT_COLOR]];
  const label = labelOf(race, lane);
  const [number, unit] = valueAndUnit(printedMs(lane.r));
  const fastest = live.R.mode === 'trade' ? live.R.best : null;
  return [
    [label, SOFT_FONT, SOFT_COLOR],
    // One number stands out: the fastest route that works.
    lane.r === fastest ? [`${number} `, `650 14px ${FONT}`, '#fff'] : [`${number} `, SOFT_FONT, SOFT_COLOR],
    [unit, SOFT_FONT, SOFT_COLOR],
    [weatherCost(race, lane), `600 13px ${FONT}`, '#ffd08a'],
  ];
}

export function drawSimpleLane(pen: Pen, race: Race, lane: WayLane): void {
  const baseline = race.stack ? lane.y + 13 : middleOf(race, lane) + 4.5;
  const right = xInLane(race, lane, lane.r.ms);
  pen.globalAlpha = lane.dead ? 0.45 : 1;
  pen.font = `500 13px ${FONT}`;
  pen.fillStyle = '#c4d9e8';
  pen.fillText(laneName(race, lane), 0, baseline);
  drawLine(pen, race, lane, right);

  const parts = timeParts(race, lane);
  let x = right + 12;
  if (race.stack) {
    // Name and time share one line above the lane, so the time ends at the right edge.
    x = race.w;
    for (const [text, font] of parts) {
      pen.font = font;
      x -= pen.measureText(text).width;
    }
  }
  pen.globalAlpha = lane.dead ? 0.9 : 1;
  for (const [text, font, color] of parts) {
    pen.font = font;
    pen.fillStyle = color;
    pen.fillText(text, x, baseline);
    x += pen.measureText(text).width;
  }
  pen.globalAlpha = 1;
}
