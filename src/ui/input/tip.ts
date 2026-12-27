// The small box beside the city under the mouse: name, main exchange, local time and what a click does.
import { mapPanels, overlap } from '../../map/names.ts';
import { cam } from '../../map/projection.ts';
import { city, route } from '../../model/routes.ts';
import { escapeHtml, labeledTime } from '../../text/format.ts';
import { clock } from '../card/market.ts';
import { $ } from '../dom.ts';
import { type Box, S } from '../state.ts';
import { TAP } from '../status.ts';
import { weatherNow } from '../update.ts';

/** Room between the pointer and the box, and between the box and the edge of the map, in pixels. */
const GAP = 16;
const EDGE = 8;

function hours(id: string): string {
  const place = city[id];
  const { now, open } = clock(place);
  if (!place.open) return escapeHtml(now);
  return `${escapeHtml(now)}. ${escapeHtml(place.mk ?? '')}: ${open ? 'open now' : 'closed now'}`;
}
/** The time from the city that the visitor has chosen before. */
function timeFrom(start: string | null, id: string): string {
  if (!start || start === id) return '';
  return `<span class="v">${labeledTime(route(start, id, weatherNow()))} from ${escapeHtml(city[start].n)}</span>`;
}
function whatTapDoes(id: string): string {
  if (S.pick) return id === S.pick ? '' : `<span>${TAP} to end the route here</span>`;
  if (id === S.a) return '';
  return `<span>${TAP} to ${S.mode === 'shock' ? 'send the news from' : 'start a route'} here</span>`;
}

/** The first of four places around the pointer that covers no control. */
function placeFor(width: number, height: number, x: number, y: number): [left: number, top: number] {
  const right = x + GAP;
  const left = x - width - GAP;
  const below = y + GAP;
  const above = y - height - GAP;
  const places = [
    [right, below],
    [left, below],
    [right, above],
    [left, above],
  ].map(([px, py]): [number, number] => [
    Math.max(EDGE, Math.min(cam.w - width - EDGE, px)),
    Math.max(EDGE, Math.min(cam.h - height - EDGE, py)),
  ]);
  const free = places.find(([px, py]) => {
    const box: Box = [px, py, width, height];
    return !mapPanels.some((control) => overlap(box, control));
  });
  return free ?? places[0];
}

export function showTip(id: string, x: number, y: number): void {
  const tip = $('tip');
  const start = S.pick || (S.mode === 'shock' ? S.a : null);
  const exchange = city[id].dc[0]?.[0] ?? '';
  tip.innerHTML = `<b>${escapeHtml(city[id].n)}</b><span>${escapeHtml(exchange)}</span><span>${hours(id)}</span>${timeFrom(start, id)}${whatTapDoes(id)}`;
  tip.hidden = false;
  const [left, top] = placeFor(tip.offsetWidth, tip.offsetHeight, x, y);
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}
export function hideTip(): void {
  $('tip').hidden = true;
}
