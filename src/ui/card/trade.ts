// The card of one route: its time, the weather, each leg with its sources, the alternatives and the two cities.

import { LIGHT } from '../../model/geometry.ts';
import { city, MEDIA, noteOf, ordinaryTime, placeName, route } from '../../model/routes.ts';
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
  printedMs,
  valueAndUnit,
} from '../../text/format.ts';
import {
  bitsPerSecond,
  cityName,
  formatBandwidth,
  leadInWords,
  linkEvidence,
  mediaInWords,
  mixedInWords,
  wayInWords,
} from '../../text/links.ts';
import { linksByName } from '../../text/sources.ts';
import type { LinkLeg, LinkRoute, Medium } from '../../types.ts';
import { S, type TradeResult } from '../state.ts';
import { weatherNow } from '../update.ts';
import { idealLink } from './ideal.ts';
import { cityBlock } from './market.ts';
import { beforeNumber, detailsButton } from './parts.ts';
import { weatherEffect, weatherList } from './weather.ts';

/** Light in hollow-core fiber, in km per ms. */
const HOLLOW_CORE = LIGHT * 0.997;
/** On shorter routes, in km, the way up to the satellites and down again counts most. */
const SHORT_FOR_SATELLITES = 2500;
/** A satellite path that needs this much longer than light is a detour that the card explains. */
const SATELLITE_DETOUR = 1.4;

// ---------- the time, and what carries the message

const COLOR_OF: Record<string, Medium> = { microwave: 'mw', shortwave: 'hf', cable: 'fib' };

/** Under the big number: what carries the message and how far ahead it is. Always about two lines, so that the weather below stays where it is. */
function carrier({ best, glass }: TradeResult): string {
  const words = capital(mediaInWords(best));
  const colored = words.replace(
    /microwave|shortwave|cable/gi,
    (word: string) => `<b class="${COLOR_OF[word.toLowerCase()]}">${word}</b>`,
  );
  const way = best.legs.some((leg) => leg.E.hy) ? words : colored;
  if (!best.air) return `${way} only.`;
  const ahead = leadInWords(best, glass, glass.ms - best.ms).replace(/ (?=[mµ]s$)/, '&nbsp;');
  return `${way}, ${ahead} faster than the best cable.`;
}

/** A shortwave link that is open for only a part of the day. */
function openingHours(best: LinkRoute): string {
  const leg = best.legs.find(({ E }) => E.hrs);
  if (!leg) return '';
  const otherwise = route(S.a, S.b, S.weather === 'rain' ? 'both' : 'storm');
  return `The shortwave link runs only part of the day, about ${leg.E.hrs} hours in its operator’s example. At other times the message needs ${labeledTime(otherwise)}.`;
}

/** On routes from and to Los Angeles the card says that we found no radio there, except on those along the West Coast. */
function saysCalifornia(): boolean {
  const pair = [S.a, S.b];
  return S.weather === 'clear' && pair.includes('lax') && !pair.includes('sfo') && !pair.includes('sea');
}

function remarks({ best, glass }: TradeResult): string {
  const weather = weatherEffect();
  const parts: string[] = [];
  if (weather) parts.push(weather);
  else if (best.air) {
    if (best.legs.length > 1) parts.push(`${capital(wayInWords(best))}.`);
    if (best.legs.some((leg) => leg.m !== 'fib')) {
      const longer = glass.len > best.len ? ', and the cable takes a longer path' : '';
      parts.push(`Light in glass fiber is <a href="#media">a third slower than radio</a>${longer}.`);
    }
  }
  const hours = openingHours(best);
  if (hours) parts.push(hours);
  if (saysCalifornia()) parts.push('We found no radio link for sale from California.');
  return parts.length ? `<p>${parts.join(' ')}</p>` : '';
}

function comparedWithLight({ best, light, sat }: TradeResult): string {
  const share = (light.ms / best.ms) * 100;
  // An upper limit of the time is a lower limit of the speed.
  const speed =
    labelBefore(best) === 'under ' ? `over ${Math.floor(share)}` : `${labelBefore(best)}${Math.round(share)}`;
  let text = `Light needs about ${formatTime(light.ms)} for the shortest path of ${formatKm(light.len)} km, and no signal can be faster. With all detours, the message covers this distance at ${speed}% of light speed.`;
  if (sat && sat.ms < best.ms)
    text += ` <span class="s">In <a href="#space">our simulation</a>, laser satellites need ${formatTime(sat.ms)}, without the delay of real equipment.</span>`;
  if (sat && sat.ms > light.ms * SATELLITE_DETOUR) {
    const reason =
      light.len < SHORT_FOR_SATELLITES
        ? 'On a route this short, a satellite signal spends much of its time going up 550 km and coming back down.'
        : 'The shortest path crosses the far north, where none of the simulated satellites flies, so a satellite signal takes a long detour.';
    text += ` <span class="s">${reason}</span>`;
  }
  return `<p>${text}</p>`;
}

// ---------- each leg

function legRow(leg: LinkLeg): string {
  const { E } = leg;
  let medium = '';
  if (E.hy) medium = `<p class="q">${mixedInWords(E)}.</p>`;
  else if (leg.m !== 'fib') medium = `<p class="q">${MEDIA[leg.m].n}, ${formatKm(leg.len)} km.</p>`;
  const about = E.op ? `<p>${escapeHtml(E.op)}</p>` : '';
  return `<li>${iconSvg(MEDIUM_ICON[leg.m], MEDIA[leg.m].c)}<div><b>${escapeHtml(placeName(leg.from))} to ${escapeHtml(placeName(leg.to))}</b>${about}${medium}</div><b class="t">${labelBefore(E)}${formatTime(leg.ms)}</b>${linkEvidence(E, true)}</li>`;
}

/** The times of all legs as a sum. */
function total(best: LinkRoute): string {
  if (best.legs.length < 2) return '';
  // Short legs stand in ms too, so that all parts of the sum have the same unit.
  const times = best.legs.map(({ ms }) => (ms < 0.995 ? ms.toFixed(2) : formatTime(ms).replace(' ms', '')));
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
  const parts: string[] = [];
  if (isApproximate(best))
    parts.push(
      best.est
        ? '“About” means that the time is at least partly calculated, rough or measured on an ordinary network.'
        : '“About” means that we added up the times of several links.',
    );
  if (best.legs.length > 1) parts.push('The steps are rounded, so they may not add up exactly.');
  const back = route(S.b, S.a, weatherNow());
  const thereAndBack = {
    ms: best.ms + back.ms,
    est: isApproximate(best) || isApproximate(back),
    lim: best.lim || back.lim,
  };
  parts.push(`There and back takes ${labeledTime(thereAndBack)}.`);
  const note = noteOf(S.a, S.b);
  if (note) parts.push(`${escapeHtml(note[0])} ${linksByName(note[1])}`);
  return `<p class="note">${parts.join(' ')}</p>`;
}

// ---------- other ways, and the cities

const other = (icon: string, text: string, time: string): string =>
  `<li>${icon}<span>${text}</span><b>${time}</b></li>`;

function alternatives({ best, glass, sat }: TradeResult): string {
  const rows: string[] = [];
  if (best.air) rows.push(other(iconSvg('cable', MEDIA.fib.c), 'Best cable route', labeledTime(glass)));
  const dream = idealLink(S.a, S.b);
  if (dream)
    rows.push(other(iconSvg(MEDIUM_ICON[dream.k], MEDIA[dream.k].c), dream.say, `about ${formatTime(dream.ms)}`));
  if (sat) {
    const range = `${formatTime(sat.lo)} to ${formatTime(sat.hi)}`;
    const text = `Laser satellites (simulated, best case), travel time only: ${range} as they move.`;
    rows.push(other(iconSvg('sat', MEDIA.sat.c), text, formatTime(sat.ms)));
  }
  rows.push(
    other(
      iconSvg('hollow', MEDIA.fib.c),
      'The same cable route in hollow-core fiber, in theory.',
      formatTime(glass.len / HOLLOW_CORE),
    ),
  );
  const measured = ordinaryTime(S.a, S.b);
  if (measured) {
    const [thereAndBack, source, farEnd] = measured;
    const text = `An ordinary network, measured. ${farEnd ? `${escapeHtml(farEnd)}. ` : ''}${linksByName(source)}`;
    rows.push(other(iconSvg('web', 'currentColor'), text, formatTime(thereAndBack / 2)));
  }
  return `<ul class="alt">${rows.join('')}</ul>`;
}

/** Many exchanges stand in data centers of one company. The first one of this pair is the example. */
function equinix(): string {
  const places = [S.a, S.b].flatMap((id) => city[id].dc.map(([, where]) => where));
  const [, name] = /Equinix ([A-Z]+\d+)/.exec(places.join()) ?? [];
  return name ? `<p class="clk">The company Equinix runs data centers such as ${name}.</p>` : '';
}

export function tradeCard(R: TradeResult, inAllWeather: LinkRoute[]): string {
  const { best } = R;
  const [number, unit] = valueAndUnit(printedMs(best));
  return `
  <div class="lead"><p class="big">${beforeNumber(best)}<b>${number}</b> ${unit} one way</p><p class="by">${carrier(R)}</p></div>
  ${weatherList(inAllWeather)}
  <div class="lead say">${remarks(R)}${comparedWithLight(R)}</div>
  <div class="deep"><h2 class="sr">Route details</h2>
  <h3 tabindex="-1">Route</h3><ol class="legs">${best.legs.map(legRow).join('')}</ol>${total(best)}${narrowest(best)}
  ${remarksOnTheTime(best)}
  <h3>Alternatives</h3>${alternatives(R)}
  <h3>Cities</h3>${equinix()}<div class="ends">${cityBlock(S.a)}${cityBlock(S.b)}</div></div>${detailsButton()}`;
}
