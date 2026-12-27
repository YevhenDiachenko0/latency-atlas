// Turns numbers into text: times with their label, lengths and months. Also two small helpers for HTML.
// The page draws with the functions in this folder, and the build uses the same ones for the extra pages, so both always agree.
import type { PathMedium, Timed } from '../types.ts';

const HTML_CODES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Makes a text safe inside HTML. A missing text becomes an empty one. */
export const esc = (text = ''): string => text.replace(/[&<>"']/g, (character) => HTML_CODES[character]);

/** A time as number and unit: microseconds below 1 ms, two decimals below 10 ms, then one. */
export function num(ms: number): [value: string, unit: string] {
  // The computer stores some halves slightly too low, such as 1.005. The tiny extra makes sure that they are rounded up.
  const value = ms + 1e-7;
  if (value < 0.995) return [Math.round(value * 1000).toString(), 'µs'];
  return [value.toFixed(value < 9.995 ? 2 : 1), 'ms'];
}
/** A time with its unit, such as "12.3 ms". */
export const fmt = (ms: number): string => num(ms).join(' ');

/** A length in km: one decimal below 10 km, then whole numbers. */
export const kmf = (km: number): string => (km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en-GB'));
/** A length inside a calculation. Below 1,000 km it keeps one decimal, so that the printed sum gives the printed time. */
export const kmq = (km: number): string => (km < 1000 ? String(Number(km.toFixed(1))) : kmf(km));

/** Is the time calculated, rounded, measured on an ordinary network or our own sum? */
export const rough = (time: Timed): boolean => Boolean(time.est || time.qt || time.ord || time.sum);

/** The word before a time. */
export function pre(time: Timed): 'about ' | 'under ' | '' {
  if (rough(time)) return 'about ';
  return time.lim ? 'under ' : '';
}

/** The time to print. An upper limit is rounded up, because "under" would be wrong for a lower number. */
export function up(time: Timed): number {
  const { ms } = time;
  if (!time.lim || rough(time)) return ms;
  // As many decimals as num() prints.
  const stepsPerMs = ms < 0.995 ? 1000 : ms < 9.995 ? 100 : 10;
  return Math.ceil(ms * stepsPerMs - 1e-4) / stepsPerMs;
}

/** A time with its label, such as "about 12.3 ms". */
export const tm = (time: Timed): string => pre(time) + fmt(up(time));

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
export function month(date: string): string {
  const parts = /^(\d{4})-(\d\d)/.exec(date);
  return parts ? `${MONTHS[Number(parts[2]) - 1]} ${parts[1]}` : date;
}

/** Stripes in the colors of cable and radio, for a link that is part radio, part cable. */
export const HY = 'repeating-linear-gradient(90deg,#8fd3ff 0 9px,#ff5c8a 9px 14px)';

/** The names of the pictures for ico(). */
export const MI: Record<PathMedium, string> = { mw: 'tower', hf: 'wave', fib: 'cable', sat: 'sat', light: 'ray' };
/** One of the small pictures that stand at the top of index.html. */
export const ico = (name: string, color = 'currentColor'): string =>
  `<svg class="i" style="color:${color}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
