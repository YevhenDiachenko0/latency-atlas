// The card of one route: its time, the weather, each leg with its sources, the alternatives and the two cities.
import { C } from '../../model/geometry.ts';
import { city, MED, noteOf, ordinary, place, route } from '../../model/routes.ts';
import { esc, fmt, ico, kmf, MI, num, pre, rough, tm, up } from '../../text/format.ts';
import { bits, byWay, cityName, lead, mixed, path, prov, rate } from '../../text/links.ts';
import { srcs } from '../../text/sources.ts';
import type { LinkLeg, LinkRoute, Medium } from '../../types.ts';
import { S, type TradeResult } from '../state.ts';
import { wx } from '../update.ts';
import { ideal } from './ideal.ts';
import { cityBlock } from './market.ts';
import { beforeNumber, detailsButton } from './parts.ts';
import { weatherList, why } from './weather.ts';

/** Light in hollow-core fiber, in km per ms. */
const HOLLOW_CORE = C * 0.997;
/** On shorter routes, in km, the way up to the satellites and down again counts most. */
const SHORT_FOR_SATELLITES = 2500;
/** A satellite path that needs this much longer than light is a detour that the card explains. */
const SATELLITE_DETOUR = 1.4;

const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

// ---------- the time, and what carries the message

const COLOR_OF: Record<string, Medium> = { microwave: 'mw', shortwave: 'hf', cable: 'fib' };

/** Under the big number: what carries the message and how far ahead it is. Always about two lines, so that the weather below stays where it is. */
function carrier({ best, glass }: TradeResult): string {
  const words = capital(byWay(best));
  const colored = words.replace(
    /microwave|shortwave|cable/gi,
    (word: string) => `<b class="${COLOR_OF[word.toLowerCase()]}">${word}</b>`,
  );
  const way = best.legs.some((leg) => leg.E.hy) ? words : colored;
  if (!best.air) return `${way} only.`;
  const ahead = lead(best, glass, glass.ms - best.ms).replace(/ (?=[mµ]s$)/, '&nbsp;');
  return `${way}, ${ahead} faster than the best cable.`;
}

/** A shortwave link that is open for only a part of the day. */
function openingHours(best: LinkRoute): string {
  const leg = best.legs.find(({ E }) => E.hrs);
  if (!leg) return '';
  const otherwise = route(S.a, S.b, S.sc === 'rain' ? 'both' : 'storm');
  return `The shortwave link runs only part of the day, about ${leg.E.hrs} hours in its operator’s example. At other times the message needs ${tm(otherwise)}.`;
}

/** On routes from and to Los Angeles the card says that we found no radio there, except on those along the West Coast. */
function saysCalifornia(): boolean {
  const pair = [S.a, S.b];
  return S.sc === 'clear' && pair.includes('lax') && !pair.includes('sfo') && !pair.includes('sea');
}

function remarks({ best, glass }: TradeResult): string {
  const weather = why();
  const parts: string[] = [];
  if (weather) parts.push(weather);
  else if (best.air) {
    if (best.legs.length > 1) parts.push(`${capital(path(best))}.`);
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
  const speed = pre(best) === 'under ' ? `over ${Math.floor(share)}` : `${pre(best)}${Math.round(share)}`;
  let text = `Light needs about ${fmt(light.ms)} for the shortest path of ${kmf(light.len)} km, and no signal can be faster. The message covers this distance at ${speed}% of light speed.`;
  if (sat && sat.ms < best.ms)
    text += ` <span class="s">In <a href="#space">our simulation</a>, laser satellites need ${fmt(sat.ms)}, without the delay of real equipment.</span>`;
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
  if (E.hy) medium = `<p class="q">${mixed(E)}.</p>`;
  else if (leg.m !== 'fib') medium = `<p class="q">${MED[leg.m].n}, ${kmf(leg.len)} km.</p>`;
  const about = E.op ? `<p>${esc(E.op)}</p>` : '';
  return `<li>${ico(MI[leg.m], MED[leg.m].c)}<div><b>${esc(place(leg.from))} to ${esc(place(leg.to))}</b>${about}${medium}</div><b class="t">${pre(E)}${fmt(leg.ms)}</b>${prov(E, true)}</li>`;
}

/** The times of all legs as a sum. */
function total(best: LinkRoute): string {
  if (best.legs.length < 2) return '';
  // Short legs stand in ms too, so that all parts of the sum have the same unit.
  const times = best.legs.map(({ ms }) => (ms < 0.995 ? ms.toFixed(2) : fmt(ms).replace(' ms', '')));
  return `<p class="total"><span>${times.join(' + ')} =</span> <b>${tm(best)}</b></p>`;
}

const isCable = (leg: LinkLeg): boolean => leg.m === 'fib' && !leg.E.hy;

/** A chain can carry no more than its narrowest link. */
function narrowest({ legs }: LinkRoute): string {
  if (legs.length < 2) return '';
  const [narrow] = legs.filter((leg) => bits(leg.E)).sort((p, q) => bits(p.E) - bits(q.E));
  if (!narrow) return '';
  // A link whose bandwidth nobody publishes could be even narrower. Only a cable beside a radio link is surely wider.
  const unknown = legs.filter((leg) => !bits(leg.E));
  if (unknown.some((leg) => !isCable(leg) || isCable(narrow))) return '';
  return `<p class="q nar">The link with the lowest bandwidth limits the whole route: ${esc(cityName(narrow.from))} to ${esc(cityName(narrow.to))}, ${rate(narrow.E)}.</p>`;
}

function remarksOnTheTime(best: LinkRoute): string {
  const parts: string[] = [];
  if (rough(best))
    parts.push(
      best.est
        ? '“About” means that the time is at least partly calculated, rough or measured on an ordinary network.'
        : '“About” means that we added up the times of several links.',
    );
  if (best.legs.length > 1) parts.push('The steps are rounded, so they may not add up exactly.');
  const back = route(S.b, S.a, wx());
  const thereAndBack = { ms: best.ms + back.ms, est: rough(best) || rough(back), lim: best.lim || back.lim };
  parts.push(`There and back takes ${tm(thereAndBack)}.`);
  const note = noteOf(S.a, S.b);
  if (note) parts.push(`${esc(note[0])} ${srcs(note[1])}`);
  return `<p class="note">${parts.join(' ')}</p>`;
}

// ---------- other ways, and the cities

const other = (icon: string, text: string, time: string): string =>
  `<li>${icon}<span>${text}</span><b>${time}</b></li>`;

function alternatives({ best, glass, sat }: TradeResult): string {
  const rows: string[] = [];
  if (best.air) rows.push(other(ico('cable', MED.fib.c), 'Best cable route', tm(glass)));
  const dream = ideal(S.a, S.b);
  if (dream) rows.push(other(ico(MI[dream.k], MED[dream.k].c), dream.say, `about ${fmt(dream.ms)}`));
  if (sat) {
    const range = `${fmt(sat.lo)} to ${fmt(sat.hi)}`;
    const text = `Laser satellites (simulated), travel time only: ${range} as they move.`;
    rows.push(other(ico('sat', MED.sat.c), text, fmt(sat.ms)));
  }
  rows.push(
    other(
      ico('hollow', MED.fib.c),
      'The same cable route in hollow-core fiber, in theory.',
      fmt(glass.len / HOLLOW_CORE),
    ),
  );
  const measured = ordinary(S.a, S.b);
  if (measured) {
    const [thereAndBack, source, farEnd] = measured;
    const text = `An ordinary network, measured. ${farEnd ? `${esc(farEnd)}. ` : ''}${srcs(source)}`;
    rows.push(other(ico('web', 'currentColor'), text, fmt(thereAndBack / 2)));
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
  const [number, unit] = num(up(best));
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
