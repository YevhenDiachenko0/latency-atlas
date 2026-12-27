// How long a message of a given size needs to get into each kind of link.

import { MEDIA, route } from '../model/routes.ts';
import { capital, labeledTime } from '../text/format.ts';
import type { PathMedium } from '../types.ts';
import { buttonsOf, onButton } from './buttons.ts';
import { $, press } from './dom.ts';
import { numberNotes } from './notes.ts';

interface Rate {
  name: string;
  /** What exactly the rate covers, and when. */
  what: string;
  /** Bits per second, and the same as text. */
  bits: number;
  text: string;
  medium: PathMedium;
  /** Names of its sources in facts.json. */
  sources: string;
}
const RATES: Rate[] = [
  {
    name: 'Shortwave radio',
    what: 'one link from Chicago to London, tested in 2023',
    bits: 1200,
    text: '1.2 kbit/s',
    medium: 'hf',
    sources: 'hf-audit-rate',
  },
  {
    name: 'Microwave towers',
    what: 'one typical radio channel from Chicago to New Jersey, 2012',
    bits: 1.65e8,
    text: '165 Mbit/s',
    medium: 'mw',
    sources: 'mw-radio-rate mw-anova-dc',
  },
  {
    name: 'Short links in New Jersey',
    what: 'laser links of one operator, 2026',
    bits: 1e10,
    text: '10 Gbit/s',
    medium: 'mw',
    sources: 'nj-10g',
  },
  {
    name: 'One laser between satellites',
    what: 'Starlink’s stated maximum in January 2026',
    bits: 2e11,
    text: '200 Gbit/s',
    medium: 'sat',
    sources: 'sat-starlink lasers-v3',
  },
  {
    name: 'Hollow-core fiber',
    what: 'one fiber in a lab test, 2025',
    bits: 2.56e13,
    text: '25.6 Tbit/s',
    medium: 'fib',
    sources: 'hcf-tests',
  },
  {
    name: 'A whole ocean cable',
    what: 'Dunant, from Virginia to France, with 12 pairs of glass fibers, 2021',
    bits: 2.5e14,
    text: '250 Tbit/s',
    medium: 'fib',
    sources: 'cab-dunant',
  },
];
/** A message uses only one of the many colors of light in a fiber, and one color carries this many bits per second. */
const ONE_COLOR = 8e11;
const MANY_COLORS = 1e13;

interface Message {
  id: string;
  bits: number;
  text: string;
}
const MESSAGES: Message[] = [
  { id: 'code', bits: 6, text: 'a 6-bit code' },
  { id: 'add', bits: 288, text: 'news of one new order, 36 bytes' },
  { id: 'fix', bits: 1200, text: 'an order sent as text, about 150 bytes' },
  { id: 'burst', bits: 5.11e8, text: 'all US option prices in the busiest 10 ms, about 0.5 gigabits' },
];
let [chosen] = MESSAGES;

/** Where the lines of the scale stand: 1 kbit/s, 1 Mbit/s, 1 Gbit/s and 1 Tbit/s, in powers of ten above 100 bit/s. */
const SCALE_LINES = [1, 4, 7, 10];
/** The whole width of the scale in powers of ten. */
const SCALE_WIDTH = 12.4;
const onScale = (bits: number): number => Math.log10(bits) - 2;

const UNITS: [seconds: number, unit: string][] = [
  [1, 's'],
  [1e-3, 'ms'],
  [1e-6, 'µs'],
  [1e-9, 'ns'],
];
const HOUR = 3600;
const DAY = 24 * HOUR;
const whole = (n: number): string => Math.round(n).toLocaleString('en-GB');

function duration(seconds: number): string {
  if (seconds >= 2 * DAY) return `${whole(seconds / DAY)} days`;
  if (seconds >= 2 * HOUR) return `${Math.round(seconds / HOUR)} hours`;
  const match = UNITS.find(([size]) => seconds >= size * 0.995);
  if (!match) return 'under 1 ns';
  const [size, unit] = match;
  const value = seconds / size;
  if (value >= 99.5) return `${whole(value)} ${unit}`;
  return `${value.toFixed(value >= 9.95 ? 0 : 1)} ${unit}`;
}

function rateRow({ name, what, bits, text, medium, sources }: Rate): string {
  const place = onScale(bits);
  const lines = SCALE_LINES.map((x) => `<u style="--x:${x}"></u>`).join('');
  const bar = `<i style="--n:${place.toFixed(3)};width:calc((100% - 92px)*${(place / SCALE_WIDTH).toFixed(4)})"></i>`;
  const time = duration(chosen.bits / (bits > MANY_COLORS ? ONE_COLOR : bits));
  return `<li style="--c:${MEDIA[medium].c}"><b>${name}</b><small>${what}<sup data-f="${sources}"></sup></small><span class="rt">${lines}${bar}<em>${text}</em></span><span class="tt">${time}</span></li>`;
}

function show(): void {
  for (const button of buttonsOf($('msgs'))) press(button, button.dataset.k === chosen.id);
  $('rates').innerHTML = RATES.map(rateRow).join('');
  numberNotes($('rates'));
}

export function startBandwidth(): void {
  $('aft-hf').textContent = labeledTime(route('chi', 'lon', 'clear'));
  $('aft-fib').textContent = labeledTime(route('chi', 'lon', 'both'));
  $('msgs').innerHTML = MESSAGES.map(
    ({ id, text }) => `<button type="button" data-k="${id}">${capital(text)}</button>`,
  ).join('');
  onButton($('msgs'), (button) => {
    chosen = MESSAGES.find(({ id }) => id === button.dataset.k) ?? chosen;
    show();
  });
  show();
}
