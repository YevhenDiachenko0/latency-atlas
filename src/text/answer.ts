// What stands under the two cities: the time, what carries the message, and the buttons for the weather.
import type { LinkRoute, Medium, Timed, WeatherId } from '../types.ts';
import {
  capital,
  formatTime,
  iconSvg,
  labelBefore,
  labeledTime,
  printedMs,
  valueAndUnit,
  WEATHER_ICONS,
} from './format.ts';
import { leadInWords, mediaInWords, onlySometimes } from './links.ts';

/** The main number is a time: "about 9.09 ms". */
export function mainTime(time: Timed): string {
  const [number, unit] = valueAndUnit(printedMs(time));
  return `${labelBefore(time)}<strong>${number}<small> ${unit}</small></strong>`;
}

/** The main number of a route. */
export const oneWay = (time: Timed): string => `${mainTime(time)} one way`;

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

/** The fastest route in clear weather: what carries the message, and how far it is ahead of the best cable. */
export function fastestInWords(best: LinkRoute, cable: LinkRoute): string {
  const way = carrierInWords(best);
  if (!best.air) return `${way} only.`;
  return `${way}, ${leadInWords(best, cable, cable.ms - best.ms)} faster than the best cable${onlySometimes(best)}.`;
}

/** The times that the map shows for a route. The visitor can hide the real links and those in theory. */
interface TimesOnMap {
  light: { ms: number };
  best?: Timed;
  cable?: Timed;
  wish?: { ms: number } | null;
  sat?: { ms: number } | null;
}
/** The times of a route in one sentence, for screen readers. */
export function timesInWords(from: string, to: string, { light, best, cable, wish, sat }: TimesOnMap): string {
  const times = [`light limit ${formatTime(light.ms)}`];
  if (best) times.push(`fastest working route ${labeledTime(best)}`);
  if (cable) times.push(`best cable ${labeledTime(cable)}`);
  if (wish) times.push(`direct radio link in theory ${formatTime(wish.ms)}`);
  if (sat) times.push(`simulated satellites ${formatTime(sat.ms)}`);
  return `${from} to ${to}: ${times.join(', ')}, one way.`;
}

export const WEATHER: WeatherId[] = ['clear', 'rain', 'storm', 'both'];
export const WEATHER_NAME: Record<WeatherId, string> = {
  clear: 'Clear sky',
  rain: 'Heavy rain',
  storm: 'Solar storm',
  both: 'Rain and solar storm',
};

/** Four buttons with a picture each. Only the chosen one shows its name, the longest one in short. */
export const weatherButtons = (now: WeatherId): string =>
  WEATHER.map((id) => {
    const chosen = id === now;
    const name = chosen ? `<span>${id === 'both' ? 'Both' : WEATHER_NAME[id]}</span>` : '';
    const label = id === 'both' ? `Both: ${WEATHER_NAME[id].toLowerCase()}` : WEATHER_NAME[id];
    return `<button type="button" data-k="${id}" aria-pressed="${chosen}" aria-label="${label}" title="${WEATHER_NAME[id]}">${iconSvg(WEATHER_ICONS[id])}${name}</button>`;
  }).join('');
