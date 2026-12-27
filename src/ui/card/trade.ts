// One route: its time and what carries the message, and the card with the sources and the details.

import { LIGHT } from '../../model/geometry.ts';
import { city, MEDIA, mainMedium, ordinaryTime } from '../../model/routes.ts';
import { carrierInWords, fastestInWords, oneWay } from '../../text/answer.ts';
import { escapeHtml, formatTime, iconSvg, labeledTime, MEDIUM_ICON } from '../../text/format.ts';
import { sayOnlySometimes, wayInWords } from '../../text/links.ts';
import { DECK } from '../../text/pages.ts';
import { aboutRoute, lightLimit, sourcesOf } from '../../text/route.ts';
import { linksByName } from '../../text/sources.ts';
import type { Route, SatelliteStats } from '../../types.ts';
import { type Panel, S, type TradeResult } from '../state.ts';
import { idealLink } from './ideal.ts';
import { cityBlock, cityCaveats } from './market.ts';
import { type Answer, twoParts } from './parts.ts';
import { slowerThan, timesInAllWeather, weatherEffect, weatherReason } from './weather.ts';

/** Light in hollow-core fiber, in km per ms. */
const HOLLOW_CORE = LIGHT * 0.997;
/** On shorter routes, in km, the way up to the satellites and down again counts most. */
const SHORT_FOR_SATELLITES = 2500;
/** A satellite path that needs this much longer than light is a detour that the card explains. */
const SATELLITE_DETOUR = 1.4;

// ---------- the time, and what carries the message

/** What carries the message and how far ahead it is, or what the weather or the choice of one kind of link has changed. */
function carrier({ best, glass, dead, fastest }: TradeResult): string {
  if (dead) return weatherEffect() + sayOnlySometimes(best);
  if (best !== fastest)
    return `${carrierInWords(best)}, ${slowerThan(fastest, best)} the fastest route.${sayOnlySometimes(best)}`;
  return fastestInWords(best, glass);
}

// ---------- other ways, and the cities

const other = (icon: string, text: string, time: string): string =>
  `<li>${icon}<span>${text}</span><b>${time}</b></li>`;

/** The way of the satellites, and why it is long on some routes. */
function satellites(sat: SatelliteStats, light: Route): string {
  let text = `Laser satellites (<a href="${DECK}#space">simulated</a>, best case), travel time only: ${formatTime(sat.lo)} to ${formatTime(sat.hi)} as they move.`;
  if (sat.ms > light.ms * SATELLITE_DETOUR)
    text +=
      light.len < SHORT_FOR_SATELLITES
        ? ' On a route this short, the signal spends much of its time going up 550 km and coming back down.'
        : ' The shortest path crosses the far north, where none of the simulated satellites flies, so the signal takes a long detour.';
  return other(iconSvg('sat', MEDIA.sat.c), text, formatTime(sat.ms));
}

function alternatives({ best, fastest, glass, cable, wish, sat, light }: TradeResult): string {
  const rows: string[] = [];
  if (S.actual && fastest !== best) {
    const medium = mainMedium(fastest);
    const text = `Fastest route, ${wayInWords(fastest)}`;
    rows.push(other(iconSvg(MEDIUM_ICON[medium], MEDIA[medium].c), text, labeledTime(fastest)));
  }
  if (S.actual && best.air) rows.push(other(iconSvg('cable', MEDIA.fib.c), 'Best cable route', labeledTime(glass)));
  const dream = wish && idealLink(S.a, S.b);
  if (dream)
    rows.push(other(iconSvg(MEDIUM_ICON[dream.k], MEDIA[dream.k].c), dream.say, `about ${formatTime(dream.ms)}`));
  if (sat) rows.push(satellites(sat, light));
  if (S.theory && cable)
    rows.push(
      other(
        iconSvg('hollow', MEDIA.fib.c),
        'The same cable route in hollow-core fiber, in theory.',
        formatTime(glass.len / HOLLOW_CORE),
      ),
    );
  const measured = S.actual ? ordinaryTime(S.a, S.b) : null;
  if (measured) {
    const [thereAndBack, source, farEnd] = measured;
    const text = `An ordinary network, measured. ${farEnd ? `${escapeHtml(farEnd)}. ` : ''}${linksByName(source)}`;
    rows.push(other(iconSvg('web'), text, formatTime(thereAndBack / 2)));
  }
  return rows.length ? `<h3>Alternatives</h3><ul class="alt">${rows.join('')}</ul>` : '';
}

/** The two cities. Many exchanges stand in data centers of one company, and the first one of this pair is the example. */
function cities(): string {
  const both = [city[S.a], city[S.b]];
  const [, equinix] = /Equinix ([A-Z]+\d+)/.exec(both.flatMap((c) => c.dc.map(([, where]) => where)).join()) ?? [];
  const notes = [
    equinix ? `Names such as “Equinix ${equinix}” are data centers of the company Equinix.` : '',
    cityCaveats(both),
  ];
  return `<p class="clk">${notes.join(' ').trim()}</p><div class="ends">${cityBlock(S.a)}${cityBlock(S.b)}</div>`;
}

/** The time in each kind of weather, and what the times in bad weather assume. */
function weather({ clear }: TradeResult): string {
  const reason = weatherReason();
  if (!clear.air) return `<h3>Weather</h3><p>${reason || 'Weather doesn’t disturb the light in a cable.'}</p>`;
  const worst = `The times in rain and in a solar storm are the worst case: <a href="${DECK}#weather">rain blocks every tower</a>, and a solar storm blocks all shortwave.`;
  return `<h3>Weather</h3>${timesInAllWeather()}${reason ? `<p>${reason}</p>` : ''}<p>${worst}</p>`;
}

/** Why this way is the fastest, what else there is, and the two cities. */
function details(R: TradeResult): string {
  const about = S.actual ? `${aboutRoute(R)}${weather(R)}` : `<p>${lightLimit(R.light)}</p>`;
  return `<div class="say">${about}</div>${alternatives(R)}<h3>Cities</h3>${cities()}`;
}

const THEORY = `<div class="say"><p>We calculate these times from the length of each path and the speed of light. The satellites are <a href="${DECK}#space">simulated</a>.</p></div>`;
/** Without the real links the main number is the light limit. */
export const tradeAnswer = (R: TradeResult): Answer => ({
  number: oneWay(S.actual ? R.best : R.light),
  sentence: S.actual ? carrier(R) : 'No signal can be faster than light in a straight line.',
  button: 'Sources',
});
export function tradeCard(R: TradeResult, open: Panel): string {
  const part = open === 'details' ? details(R) : S.actual ? sourcesOf(R.best) : THEORY;
  return twoParts(open) + part;
}
