import { MED, route } from '../model/routes.ts';
import { tm } from '../text/format.ts';
import { $ } from './dom.ts';
import { mark } from './notes.ts';

// ---------- how much fits through
const RATES = [
  // name, what exactly, bit rate, printed rate, colour, source title, source url
  ['Shortwave radio', 'one link from Chicago to London, tested in 2023', 1200, '1.2 kbit/s', 'hf', 'hf-audit-rate'],
  [
    'Microwave towers',
    'one typical radio channel from Chicago to New Jersey, 2012',
    1.65e8,
    '165 Mbit/s',
    'mw',
    'mw-radio-rate mw-anova-dc',
  ],
  ['Short links in New Jersey', 'laser links of one operator, 2026', 1e10, '10 Gbit/s', 'mw', 'nj-10g'],
  [
    'One laser between satellites',
    'Starlink’s stated maximum in January 2026',
    2e11,
    '200 Gbit/s',
    'sat',
    'sat-starlink lasers-v3',
  ],
  ['Hollow-core fiber', 'one fiber in a lab test, 2025', 2.56e13, '25.6 Tbit/s', 'fib', 'hcf-tests'],
  [
    'A whole ocean cable',
    'Dunant, from Virginia to France, with 12 pairs of glass fibers, 2021',
    2.5e14,
    '250 Tbit/s',
    'fib',
    'cab-dunant',
  ],
];
const MSGS = {
  code: [6, 'a 6-bit code'],
  add: [288, 'news of one new order, 36 bytes'],
  fix: [1200, 'an order sent as text, about 150 bytes'],
  burst: [5.11e8, 'all US option prices in the busiest 10 ms, about 0.5 gigabits'],
};
let msg = 'code';
const span = (s) => {
  const u = [
    [1, 's'],
    [1e-3, 'ms'],
    [1e-6, 'µs'],
    [1e-9, 'ns'],
  ];
  for (const [k, n] of u)
    if (s >= k * 0.995) {
      const v = s / k;
      return `${v >= 99.5 ? Math.round(v).toLocaleString('en-GB') : v >= 9.95 ? v.toFixed(0) : v.toFixed(1)} ${n}`;
    }
  return 'under 1 ns';
};
const long = (s) =>
  s >= 172800
    ? `${Math.round(s / 86400).toLocaleString('en-GB')} days`
    : s >= 7200
      ? `${Math.round(s / 3600)} hours`
      : span(s);
const TICKS = [
  [1, '1 kbit/s'],
  [4, '1 Mbit/s'],
  [7, '1 Gbit/s'],
  [10, '1 Tbit/s'],
];
function ratesShow() {
  const [n] = MSGS[msg];
  for (const b of $('msgs').children) b.setAttribute('aria-pressed', b.dataset.k === msg);
  $('rates').innerHTML = RATES.map(
    ([a, d, r, t, c, k]) =>
      `<li style="--c:${MED[c].c}"><b>${a}</b><small>${d}<sup data-f="${k}"></sup></small><span class="rt">${TICKS.map(([x]) => `<u style="--x:${x}"></u>`).join('')}<i style="--n:${(Math.log10(r) - 2).toFixed(3)};width:calc((100% - 92px)*${((Math.log10(r) - 2) / 12.4).toFixed(4)})"></i><em>${t}</em></span><span class="tt">${long(n / (r > 1e13 ? 8e11 : r))}</span></li>`,
  ).join('');
  mark($('rates'));
}
export function rates() {
  $('aft-hf').textContent = tm(route('chi', 'lon', 'clear'));
  $('aft-fib').textContent = tm(route('chi', 'lon', 'both'));
  $('msgs').innerHTML = Object.entries(MSGS)
    .map(([k, [, t]]) => `<button type="button" data-k="${k}">${t[0].toUpperCase() + t.slice(1)}</button>`)
    .join('');
  $('msgs').onclick = (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (k) {
      msg = k;
      ratesShow();
    }
  };
  ratesShow();
}
