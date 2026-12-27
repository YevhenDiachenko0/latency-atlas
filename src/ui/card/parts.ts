// Pieces that the cards of all three modes share.
import { MEDIA } from '../../model/routes.ts';
import { iconSvg, RADIO_AND_CABLE_STRIPES } from '../../text/format.ts';
import type { LinkRoute } from '../../types.ts';
import type { Panel } from '../state.ts';

/** What stands under the two cities while the card is closed: the main number, one sentence, and the button that opens the card. */
export interface Answer {
  number: string;
  sentence: string;
  button: string;
}

/** A bar with one colored piece for each leg. The longest time in the list fills the whole width. */
export const bar = (route: LinkRoute, longest: number): string =>
  route.legs
    .map((leg) => {
      const color = leg.E.hy ? RADIO_AND_CABLE_STRIPES : MEDIA[leg.m].c;
      return `<i style="width:${(leg.ms / longest) * 100}%;background:${color}"></i>`;
    })
    .join('');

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
