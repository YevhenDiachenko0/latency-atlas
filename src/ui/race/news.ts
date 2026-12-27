// The race for news: one time axis with a dot and a name for every city that the news reaches.

import { DARK } from '../../map/icons.ts';
import { city, MEDIA } from '../../model/routes.ts';
import type { Pen } from '../canvas.ts';
import { strokeLine } from '../canvas.ts';
import { FONT } from '../dom.ts';
import type { Hit } from '../state.ts';
import { type NewsLane, niceStep, type Race, xAt } from './layout.ts';

/** Height of a row of names, in pixels. */
const ROW = 17;

/** Height of the time axis on the canvas. */
export const axisY = (lane: NewsLane): number => lane.y + lane.h - 22;

/** Numbers under the axis, at least 56 pixels apart. */
function drawNumbers(pen: Pen, race: Race, y: number): void {
  let step = niceStep(race.longest);
  while (xAt(race, step) - xAt(race, 0) < 56) step *= 2;
  pen.font = `450 12.5px ${FONT}`;
  pen.fillStyle = '#9fc0d8';
  for (let t = 0; t <= race.longest; t += step) {
    pen.textAlign = t ? 'center' : 'left';
    pen.fillText(t ? `${t} ms` : '0', xAt(race, t), y + 18);
  }
  pen.textAlign = 'left';
}

export function drawNews(pen: Pen, race: Race, lane: NewsLane, hits: Hit[]): void {
  const y = axisY(lane);
  pen.strokeStyle = 'rgba(255,255,255,.5)';
  pen.lineWidth = 1.5;
  strokeLine(pen, race.left, y, xAt(race, race.longest), y);
  // The view with more names has the numbers on top, see drawScale().
  if (!race.deep) drawNumbers(pen, race, y);

  pen.font = `500 13px ${FONT}`;
  pen.lineWidth = 1;
  const rows: [from: number, to: number][][] = Array.from({ length: Math.floor((lane.h - 34) / ROW) }, () => []);
  const names: [name: string, x: number, y: number][] = [];
  // The big hubs get their names first, and with them the last city.
  const last = hits[hits.length - 1];
  const rank = (hit: Hit): number => (hit === last ? 1 : city[hit.id].tier);
  const bySize = [...hits].sort((p, q) => rank(p) - rank(q) || p.r.ms - q.r.ms);
  for (const { id, r, kind } of bySize) {
    const x = xAt(race, r.ms);
    const name = city[id].n;
    const { width } = pen.measureText(name);
    const free = rows.findIndex((row) => !row.some(([from, to]) => x + width + 8 > from && x - 4 < to));
    // A city without a free row gets a line up to the top, but no name.
    const row = free < 0 ? rows.length : free;
    if (free >= 0) {
      rows[free].push([x, x + width + 4]);
      names.push([name, x + 3, y - 8 - free * ROW]);
    }
    pen.strokeStyle = MEDIA[kind].c;
    pen.globalAlpha = free < 0 ? 0.25 : 0.6;
    strokeLine(pen, x, y, x, y - 12 - row * ROW);
    // An empty ring waits for the news. race.ts fills it.
    pen.globalAlpha = 0.7;
    pen.fillStyle = DARK;
    pen.beginPath();
    pen.arc(x, y, 3, 0, 7);
    pen.fill();
    pen.stroke();
    pen.globalAlpha = 1;
  }

  // First all dark edges, then all names, so that no edge covers a name.
  pen.lineWidth = 4;
  pen.strokeStyle = 'rgba(5,22,41,.95)';
  pen.fillStyle = '#e6f2fb';
  for (const [name, left, baseline] of names) pen.strokeText(name, left, baseline);
  for (const [name, left, baseline] of names) pen.fillText(name, left, baseline);
}
