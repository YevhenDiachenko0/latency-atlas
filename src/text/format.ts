// Turns numbers into text: times with their label, lengths and months. Also two small helpers for HTML.
// The page draws with the functions in this folder, and the build uses the same ones for the extra pages, so both always agree.
import type { PathMedium, Timed, WeatherId } from '../types.ts';

const HTML_CODES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Makes a text safe inside HTML. A missing text becomes an empty one. */
export const escapeHtml = (text = ''): string => text.replace(/[&<>"']/g, (character) => HTML_CODES[character]);

/** A time as number and unit: microseconds below 1 ms, two decimals below 10 ms, then one. */
export function valueAndUnit(ms: number): [value: string, unit: string] {
  // The computer stores some halves slightly too low, such as 1.005. The tiny extra makes sure that they are rounded up.
  const value = ms + 1e-7;
  if (value < 0.995) return [Math.round(value * 1000).toString(), 'µs'];
  return [value.toFixed(value < 9.995 ? 2 : 1), 'ms'];
}
/** A time with its unit, such as "12.3 ms". */
export const formatTime = (ms: number): string => valueAndUnit(ms).join(' ');
/** Keeps each time and its unit on one line. */
export const joinUnits = (html: string): string => html.replace(/(\d) (?=[mµn]s\b)/g, '$1&nbsp;');

/** A length in km: one decimal below 10 km, then whole numbers. */
export const formatKm = (km: number): string => (km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en-GB'));
/** A length inside a calculation. Below 1,000 km it keeps one decimal, so that the printed sum gives the printed time. */
export const exactKm = (km: number): string => (km < 1000 ? String(Number(km.toFixed(1))) : formatKm(km));

/** Is the time calculated, rounded, measured on an ordinary network or our own sum? */
export const isApproximate = (time: Timed): boolean => Boolean(time.est || time.qt || time.ord || time.sum);

/** The word before a time. */
export function labelBefore(time: Timed): 'about ' | 'under ' | '' {
  if (isApproximate(time)) return 'about ';
  return time.lim ? 'under ' : '';
}

/** The time to print. An upper limit is rounded up, because "under" would be wrong for a lower number. */
export function printedMs(time: Timed): number {
  const { ms } = time;
  if (!time.lim || isApproximate(time)) return ms;
  // As many decimals as valueAndUnit() prints.
  const stepsPerMs = ms < 0.995 ? 1000 : ms < 9.995 ? 100 : 10;
  return Math.ceil(ms * stepsPerMs - 1e-4) / stepsPerMs;
}

/** A time with its label, such as "about 12.3 ms". */
export const labeledTime = (time: Timed): string => labelBefore(time) + formatTime(printedMs(time));

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
/** "December 2026" from 2026-12 or 2026-12-15. All other dates stay as they are. */
export function monthAndYear(date: string): string {
  const parts = /^(\d{4})-(\d\d)/.exec(date);
  return parts ? `${MONTHS[Number(parts[2]) - 1]} ${parts[1]}` : date;
}

/** Stripes in the colors of cable and radio, for a link that is part radio, part cable. */
export const RADIO_AND_CABLE_STRIPES = 'repeating-linear-gradient(90deg,#8fd3ff 0 9px,#ff5c8a 9px 14px)';

/** The names of the pictures for iconSvg(). */
export const MEDIUM_ICON: Record<PathMedium, string> = {
  mw: 'tower',
  hf: 'wave',
  fib: 'cable',
  sat: 'sat',
  light: 'ray',
};
/** One of the small pictures that stand at the top of index.html. */
export const iconSvg = (name: string, color = 'currentColor'): string =>
  `<svg class="i" style="color:${color}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/** The same text with a capital letter at the start. */
export const capital = (text: string): string => text[0].toUpperCase() + text.slice(1);

/** The picture of each kind of weather. */
export const WEATHER_ICONS: Record<WeatherId, string> = { clear: 'sun', rain: 'rain', storm: 'flare', both: 'both' };

/** Text for the search: small letters without accents, words with one space between them. */
export const searchText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
