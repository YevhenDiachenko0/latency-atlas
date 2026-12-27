// What stands under the two cities: the time, what carries the message, and the buttons for the weather.
import type { LinkRoute, Medium, Timed, WeatherId } from '../types.ts';
import {
  capital,
  formatTime,
  gapInWords,
  iconSvg,
  labelBefore,
  labeledTime,
  NO_GAP,
  printedMs,
  valueAndUnit,
  WEATHER_ICONS,
} from './format.ts';
import { mediaInWords, onlySometimes } from './links.ts';

/** The main number is a time: "about 9.09 ms". */
export function mainTime(time: Timed): string {
  const [number, unit] = valueAndUnit(printedMs(time));
  return `${labelBefore(time)}<strong>${number}<small> ${unit}</small></strong>`;
}

/** The main number of a route. */
export const oneWay = (time: Timed): string => `${mainTime(time)} one way`;

const COLOR_OF: Record<string, Medium> = { microwave: 'mw', shortwave: 'hf', cable: 'fib' };
/** One medium alone has its whole name, because not everybody knows that these two are radio. */
const WHOLE_NAME: Partial<Record<string, string>> = { microwave: 'microwave towers', shortwave: 'shortwave radio' };
/** What carries the message: "Shortwave radio" or "Shortwave, then cable". The words have the colors that they have on the map. */
export function carrierInWords(route: LinkRoute): string {
  const media = mediaInWords(route);
  const [first, second] = route.legs;
  const probably = first.E.unsure && !second ? 'probably ' : '';
  const words = capital(probably + (WHOLE_NAME[media] ?? media));
  if (route.legs.some((leg) => leg.E.hy)) return words;
  return words.replace(
    /(microwave|shortwave|cable)( towers| radio)?/gi,
    (name, word: string) => `<b class="${COLOR_OF[word.toLowerCase()]}">${name}</b>`,
  );
}

/** The fastest route in clear weather: what carries the message, and how far it is ahead of the best cable. */
export function fastestInWords(best: LinkRoute, cable: LinkRoute): string {
  const way = carrierInWords(best);
  if (!best.air) return `${way} only.`;
  const lead = cable.ms - best.ms < NO_GAP ? 'hardly' : gapInWords(best, cable);
  return `${way}, ${lead} faster than the best cable${onlySometimes(best)}.`;
}

/** Two long names of cities need smaller letters. */
export const areLong = (from: string, to: string): boolean => from.length + to.length > 18;

/** The times that the map shows for a route. The visitor can hide the real links, those in theory, and all but one kind. */
interface TimesOnMap {
  light: { ms: number };
  best?: Timed | null;
  cable?: Timed | null;
  /** What to call the best route. */
  name?: string;
  wish?: { ms: number } | null;
  sat?: { ms: number } | null;
}
/** The times of a route in one sentence, for screen readers. */
export function timesInWords(from: string, to: string, times: TimesOnMap): string {
  const { light, best, cable, name = 'fastest working route', wish, sat } = times;
  const words = [`light limit ${formatTime(light.ms)}`];
  if (best) words.push(`${name} ${labeledTime(best)}`);
  if (cable) words.push(`best cable ${labeledTime(cable)}`);
  if (wish) words.push(`direct radio link in theory ${formatTime(wish.ms)}`);
  if (sat) words.push(`simulated satellites ${formatTime(sat.ms)}`);
  return `${from} to ${to}: ${words.join(', ')}, one way.`;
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
    const name = chosen ? `<span>${id === 'both' ? 'Rain, storm' : WEATHER_NAME[id]}</span>` : '';
    return `<button type="button" data-k="${id}" aria-pressed="${chosen}" aria-label="${WEATHER_NAME[id]}" title="${WEATHER_NAME[id]}">${iconSvg(WEATHER_ICONS[id])}${name}</button>`;
  }).join('');
