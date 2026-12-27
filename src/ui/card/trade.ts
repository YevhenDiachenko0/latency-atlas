// One route: its time and what carries the message, and the card with the sources and the details.

import { doubts } from '../../data/notes.ts';
import { LIGHT } from '../../model/geometry.ts';
import { city, MEDIA, mainMedium, noteOf, ordinaryTime, placeName } from '../../model/routes.ts';
import { carrierInWords, fastestInWords, oneWay } from '../../text/answer.ts';
import {
  capital,
  escapeHtml,
  formatKm,
  formatTime,
  iconSvg,
  isApproximate,
  labelBefore,
  labeledTime,
  MEDIUM_ICON,
} from '../../text/format.ts';
import {
  bitsPerSecond,
  cityName,
  formatBandwidth,
  linkEvidence,
  mixedInWords,
  NO_FASTER_RADIO,
  sayOnlySometimes,
  wayInWords,
} from '../../text/links.ts';
import { DECK } from '../../text/pages.ts';
import { linksByName } from '../../text/sources.ts';
import type { LinkLeg, LinkRoute, Route, SatelliteStats } from '../../types.ts';
import { chosenRoute } from '../medium.ts';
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

/** A shortwave link that is open for only a part of the day. Only Chicago to Tokyo has hours, so its two figures stand here. */
function openingHours(best: LinkRoute): string {
  if (!best.legs.some(({ E }) => E.hrs)) return '';
  const otherwise = chosenRoute(S.a, S.b, S.weather === 'rain' ? 'both' : 'storm');
  return `The shortwave link runs only part of the day: for July 2024 its operator gives two figures, about 12 and about 6 hours. At other times the message needs ${labeledTime(otherwise)}.`;
}

/** On routes from and to Los Angeles the card says that we found no radio there, except on those along the West Coast. */
function saysCalifornia(): boolean {
  const pair = [S.a, S.b];
  return S.weather === 'clear' && pair.includes('lax') && !pair.includes('sfo') && !pair.includes('sea');
}

/** The way, and why it is the fastest. */
function explanation({ best, glass, kinds }: TradeResult): string {
  const parts: string[] = [];
  if (best.air && best.legs.length > 1) parts.push(`${capital(wayInWords(best))}.`);
  if (best.legs.some((leg) => leg.m !== 'fib')) {
    const longer = glass.len > best.len ? ', and the cable takes a longer path' : '';
    parts.push(`Light in glass fiber is <a href="${DECK}#media">a third slower than radio</a>${longer}.`);
  }
  for (const { E } of best.legs) if (doubts[E.id]) parts.push(doubts[E.id]);
  const hours = openingHours(best);
  if (hours) parts.push(hours);
  if (saysCalifornia()) parts.push('We found no radio link for sale from California.');
  else if (!kinds.length) parts.push(NO_FASTER_RADIO);
  return parts.length ? `<p>${parts.join(' ')}</p>` : '';
}

/** The time there and back, and what we found out about this pair of cities. */
function remarks({ best, medium }: TradeResult): string {
  const back = chosenRoute(S.b, S.a, S.weather, medium);
  const thereAndBack = {
    ms: best.ms + back.ms,
    est: isApproximate(best) || isApproximate(back),
    lim: best.lim || back.lim,
  };
  const note = noteOf(S.a, S.b);
  const found = note ? ` ${escapeHtml(note[0])} ${linksByName(note[1])}` : '';
  return `<p>There and back takes ${labeledTime(thereAndBack)}.${found}</p>`;
}

const lightLimit = ({ light }: TradeResult): string =>
  `Light needs about ${formatTime(light.ms)} for the shortest path of ${formatKm(light.len)} km, and no signal can be faster.`;

// ---------- each leg

/** Short legs stand in ms too, so that all parts of the sum have the same unit. */
const inMilliseconds = (ms: number): string => (ms < 0.995 ? `${ms.toFixed(2)} ms` : formatTime(ms));

function legRow(leg: LinkLeg, _: number, { length }: LinkLeg[]): string {
  const { E } = leg;
  let medium = '';
  if (E.hy) medium = `<p class="q">${mixedInWords(E)}.</p>`;
  else if (leg.m !== 'fib') medium = `<p class="q">${MEDIA[leg.m].n}, ${formatKm(leg.len)} km.</p>`;
  const about = E.op ? `<p>${escapeHtml(E.op)}</p>` : '';
  return `<li>${iconSvg(MEDIUM_ICON[leg.m], MEDIA[leg.m].c)}<div><b>${escapeHtml(placeName(leg.from))} to ${escapeHtml(placeName(leg.to))}</b>${about}${medium}</div><b class="t">${labelBefore(E)}${length > 1 ? inMilliseconds(leg.ms) : formatTime(leg.ms)}</b>${linkEvidence(E, true)}</li>`;
}

/** The times of all legs as a sum. */
function total(best: LinkRoute): string {
  if (best.legs.length < 2) return '';
  const times = best.legs.map(({ ms }) => inMilliseconds(ms).replace(' ms', ''));
  return `<p class="total"><span>${times.join(' + ')} =</span> <b>${labeledTime(best)}</b></p>`;
}

const isCable = (leg: LinkLeg): boolean => leg.m === 'fib' && !leg.E.hy;

/** A chain can carry no more than its narrowest link. */
function narrowest({ legs }: LinkRoute): string {
  if (legs.length < 2) return '';
  const [narrow] = legs.filter((leg) => bitsPerSecond(leg.E)).sort((p, q) => bitsPerSecond(p.E) - bitsPerSecond(q.E));
  if (!narrow) return '';
  // A link whose bandwidth nobody publishes could be even narrower. Only a cable beside a radio link is surely wider.
  const unknown = legs.filter((leg) => !bitsPerSecond(leg.E));
  if (unknown.some((leg) => !isCable(leg) || isCable(narrow))) return '';
  return `<p class="q nar">The link with the lowest bandwidth limits the whole route: ${escapeHtml(cityName(narrow.from))} to ${escapeHtml(cityName(narrow.to))}, ${formatBandwidth(narrow.E)}.</p>`;
}

function remarksOnTheTime(best: LinkRoute): string {
  // With one link the row "Time" says it already.
  if (best.legs.length < 2) return '';
  const about = best.est
    ? '“About” means that the time of at least one link is calculated, rough or measured on an ordinary network.'
    : '“About” means that we added up the times of several links.';
  return `<p class="note">${about} The steps are rounded, so they may not add up exactly.</p>`;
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
  const about = S.actual
    ? `${explanation(R)}<p>${lightLimit(R)}</p>${remarks(R)}${weather(R)}`
    : `<p>${lightLimit(R)}</p>`;
  return `<div class="say">${about}</div>${alternatives(R)}<h3>Cities</h3>${cities()}`;
}

const THEORY = `<div class="say"><p>We calculate these times from the length of each path and the speed of light. The satellites are <a href="${DECK}#space">simulated</a>.</p></div>`;
/** Each link of the route with its time, path and bandwidth, and who says so. */
const sources = ({ best }: TradeResult): string =>
  `<ol class="legs">${best.legs.map(legRow).join('')}</ol>${total(best)}${narrowest(best)}${remarksOnTheTime(best)}`;

/** Without the real links the main number is the light limit. */
export const tradeAnswer = (R: TradeResult): Answer => ({
  number: oneWay(S.actual ? R.best : R.light),
  sentence: S.actual ? carrier(R) : 'No signal can be faster than light in a straight line.',
  button: 'Sources',
});
export function tradeCard(R: TradeResult, open: Panel): string {
  const part = open === 'details' ? details(R) : S.actual ? sources(R) : THEORY;
  return twoParts(open) + part;
}
