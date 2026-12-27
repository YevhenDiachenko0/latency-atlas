// Pieces that the cards of all three modes share.
import { MEDIA } from '../../model/routes.ts';
import { capital, iconSvg, labelBefore, printedMs, RADIO_AND_CABLE_STRIPES, valueAndUnit } from '../../text/format.ts';
import { mediaInWords } from '../../text/links.ts';
import type { LinkRoute, Medium, Timed } from '../../types.ts';
import type { Panel } from '../state.ts';

/** What stands under the two cities while the card is closed: the main number, one sentence, and the button that opens the card. */
export interface Answer {
  number: string;
  sentence: string;
  button: string;
}

/** The main number is a time: "about 9.09 ms". */
export function mainTime(time: Timed): string {
  const [number, unit] = valueAndUnit(printedMs(time));
  return `${labelBefore(time)}<strong>${number}<small> ${unit}</small></strong>`;
}

/** A bar with one colored piece for each leg. The longest time in the list fills the whole width. */
export const bar = (route: LinkRoute, longest: number): string =>
  route.legs
    .map((leg) => {
      const color = leg.E.hy ? RADIO_AND_CABLE_STRIPES : MEDIA[leg.m].c;
      return `<i style="width:${(leg.ms / longest) * 100}%;background:${color}"></i>`;
    })
    .join('');

const COLOR_OF: Record<string, Medium> = { microwave: 'mw', shortwave: 'hf', cable: 'fib' };
/** What carries the message: "Shortwave, then cable". The words have the colors that they have on the map. */
export function carrierInWords(route: LinkRoute): string {
  const words = capital(mediaInWords(route));
  if (route.legs.some((leg) => leg.E.hy)) return words;
  return words.replace(
    /microwave|shortwave|cable/gi,
    (word) => `<b class="${COLOR_OF[word.toLowerCase()]}">${word}</b>`,
  );
}

const closeButton = `<button type="button" class="close" aria-label="Close" title="Close">${iconSvg('close')}</button>`;
const PARTS: [Panel, string][] = [
  ['sources', 'Sources'],
  ['details', 'Details'],
];

/** The first line of a card that has only one part. */
export const firstLine = (name: string): string => `<div class="first"><h2 id="part">${name}</h2>${closeButton}</div>`;

/** The first line of the card of one route, with a button for each of its two parts. */
export function twoParts(open: Panel): string {
  const buttons = PARTS.map(
    ([part, name]) => `<button type="button" data-panel="${part}" aria-pressed="${part === open}">${name}</button>`,
  );
  const [, name] = PARTS.find(([part]) => part === open) ?? [];
  return `<div class="first"><h2 class="sr" id="part">${name}</h2><div class="seg" role="group" aria-label="Part of the card">${buttons.join('')}</div>${closeButton}</div>`;
}
