// What the page says about one route: its title, the links with their sources, and why this way is the fastest.
// The card shows it, and the build writes it into the pages of the major routes.

import { doubts } from '../data/notes.ts';
import { city, kindsBetween, lightRoute, MEDIA, noteOf, placeName, route, weatherWithOnly } from '../model/routes.ts';
import type { LinkLeg, LinkRoute, Medium, MediumChoice, Route, WeatherId } from '../types.ts';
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
} from './format.ts';
import {
  bitsPerSecond,
  cityName,
  formatBandwidth,
  linkEvidence,
  mixedInWords,
  NO_FASTER_RADIO,
  sayOnlySometimes,
  wayInWords,
} from './links.ts';
import { DECK } from './pages.ts';
import { linksByName } from './sources.ts';

/** A route from a to b as the visitor sees it: in this weather, with this kind of link. */
export interface ShownRoute {
  a: string;
  b: string;
  weather: WeatherId;
  medium: MediumChoice;
  /** The fastest route, the best cable, and the straight way of light. */
  best: LinkRoute;
  glass: LinkRoute;
  light: Route;
  /** The kinds of link between the two cities. */
  kinds: Medium[];
}

// ---------- each link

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

/** Each link of the route with its time, path and bandwidth, and who says so. */
export const sourcesOf = (best: LinkRoute): string =>
  `<ol class="legs">${best.legs.map(legRow).join('')}</ol>${total(best)}${narrowest(best)}${remarksOnTheTime(best)}`;

// ---------- why this way is the fastest

/** The fastest route with this kind of link, or cable where it is missing. */
const chosen = (a: string, b: string, weather: WeatherId, medium: MediumChoice): LinkRoute =>
  route(a, b, weatherWithOnly(medium, weather));

/** A shortwave link that is open for only a part of the day. Only Chicago to Tokyo has hours, so its two figures stand here. */
function openingHours({ a, b, weather, medium, best }: ShownRoute): string {
  if (!best.legs.some(({ E }) => E.hrs)) return '';
  const otherwise = chosen(a, b, weather === 'rain' ? 'both' : 'storm', medium);
  return `The shortwave link runs only part of the day: for July 2024 its operator gives two figures, about 12 and about 6 hours. At other times the message needs ${labeledTime(otherwise)}.`;
}

/** On routes from and to Los Angeles the card says that we found no radio there, except on those along the West Coast. */
function saysCalifornia({ a, b, weather }: ShownRoute): boolean {
  const pair = [a, b];
  return weather === 'clear' && pair.includes('lax') && !pair.includes('sfo') && !pair.includes('sea');
}

/** The way, and why it is the fastest. */
function explanation(shown: ShownRoute): string {
  const { best, glass, kinds } = shown;
  const parts: string[] = [];
  if (best.air && best.legs.length > 1) parts.push(`${capital(wayInWords(best))}.`);
  if (best.legs.some((leg) => leg.m !== 'fib')) {
    const longer = glass.len > best.len ? ', and the cable takes a longer path' : '';
    parts.push(`Light in glass fiber is <a href="${DECK}#media">a third slower than radio</a>${longer}.`);
  }
  for (const { E } of best.legs) if (doubts[E.id]) parts.push(doubts[E.id]);
  const hours = openingHours(shown);
  if (hours) parts.push(hours);
  if (saysCalifornia(shown)) parts.push('We found no radio link for sale from California.');
  else if (!kinds.length) parts.push(NO_FASTER_RADIO);
  return parts.length ? `<p>${parts.join(' ')}</p>` : '';
}

/** The time there and back, and what we found out about this pair of cities. */
function remarks({ a, b, weather, medium, best }: ShownRoute): string {
  const back = chosen(b, a, weather, medium);
  const thereAndBack = {
    ms: best.ms + back.ms,
    est: isApproximate(best) || isApproximate(back),
    lim: best.lim || back.lim,
  };
  const note = noteOf(a, b);
  const found = note ? ` ${escapeHtml(note[0])} ${linksByName(note[1])}` : '';
  return `<p>There and back takes ${labeledTime(thereAndBack)}.${found}</p>`;
}

export const lightLimit = (light: Route): string =>
  `Light needs about ${formatTime(light.ms)} for the shortest path of ${formatKm(light.len)} km, and no signal can be faster.`;

/** Why this way is the fastest, the light limit, and the time there and back. */
export const aboutRoute = (shown: ShownRoute): string =>
  `${explanation(shown)}<p>${lightLimit(shown.light)}</p>${remarks(shown)}`;

// ---------- the page of a major route

/** The title of the page, which is also the name of its tab. */
export const routeTitle = (a: string, b: string, weather: WeatherId = 'clear'): string =>
  `${city[a].n} to ${city[b].n} latency: ${labeledTime(route(a, b, weather))} one way`;

/** What search engines and other websites show below the title. */
export function routeDescription(a: string, b: string): string {
  const best = route(a, b, 'clear');
  const cable = route(a, b, 'both');
  const there = labeledTime(best);
  // Nobody says what carries the message from Chicago to London, so the way stays a guess.
  const [{ E }] = best.legs;
  const way = E.unsure && best.legs.length === 1 ? `probably ${wayInWords(best)}` : wayInWords(best);
  const back = labeledTime(route(b, a, 'clear'));
  const alone = best.air ? `, and ${labeledTime(cable)} by the best cable` : '';
  const other = back === there ? '' : ` The way back takes ${back}.`;
  return `A message from ${city[a].n} to ${city[b].n} takes ${there} one way, ${way}${alone}.${sayOnlySometimes(best)}${other} See the route on a map, with the source of every time.`;
}

/** The sources of the fastest route and of the best cable, and why the fastest one is fast. The build writes this into the card, which is closed at first. */
export function routeCard(a: string, b: string): string {
  const best = route(a, b, 'clear');
  const glass = route(a, b, 'both');
  const shown: ShownRoute = {
    a,
    b,
    weather: 'clear',
    medium: 'all',
    best,
    glass,
    light: lightRoute(a, b),
    kinds: kindsBetween(a, b),
  };
  const cable = best.air ? `<h3>Best cable route</h3>${sourcesOf(glass)}` : '';
  return `${sourcesOf(best)}${cable}<div class="say">${aboutRoute(shown)}</div>`;
}
