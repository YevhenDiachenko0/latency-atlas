// Pieces that the cards of all three modes share.
import { MEDIA } from '../../model/routes.ts';
import { labelBefore, RADIO_AND_CABLE_STRIPES } from '../../text/format.ts';
import type { LinkRoute, Medium, Timed } from '../../types.ts';

/** The word before the big number: about, under or nothing. */
export const beforeNumber = (time: Timed): string => (labelBefore(time) ? `<i>${labelBefore(time).trim()}</i> ` : '');

/** A bar with one colored piece for each leg. The longest time in the list fills the whole width. */
export const bar = (route: LinkRoute, longest: number): string =>
  route.legs
    .map((leg) => {
      const color = leg.E.hy ? RADIO_AND_CABLE_STRIPES : MEDIA[leg.m].c;
      return `<i style="width:${(leg.ms / longest) * 100}%;background:${color}"></i>`;
    })
    .join('');

const COLOR_OF: Record<string, Medium> = { microwave: 'mw', shortwave: 'hf', cable: 'fib' };
/** Gives the names of the media the colors that they have on the map. */
export const colorMedia = (words: string): string =>
  words.replace(/microwave|shortwave|cable/gi, (word) => `<b class="${COLOR_OF[word.toLowerCase()]}">${word}</b>`);

/** The button at the end of the card. */
export const closeButton = '<button type="button" id="det">Close</button>';
