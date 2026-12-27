// Pieces that the cards of all three modes share.
import { MEDIA } from '../../model/routes.ts';
import { labelBefore, RADIO_AND_CABLE_STRIPES } from '../../text/format.ts';
import type { LinkRoute, Mode, Timed } from '../../types.ts';
import { S } from '../state.ts';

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

const MORE: Record<Mode, string> = {
  trade: 'Details and sources',
  shock: 'All arrival times',
  radio: 'All links and times',
};
/** The button at the end of the card. On narrow windows it opens the details. */
export const detailsButton = (): string =>
  `<button type="button" id="det" aria-expanded="${S.details}">${S.details ? 'Show less' : MORE[S.mode]}</button>`;
