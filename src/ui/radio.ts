import { AIR_TABS, airKind, airOrder, airRow, airRows } from '../text/tables.ts';
import { $ } from './dom.ts';
import { mark } from './notes.ts';
import { live } from './state.ts';

// Every radio link: those in the routing, plus DATA.air for the ones without a place on the map (short hops, planned, retired, evidence only).
let AIR_ALL = null;
export function airList() {
  AIR_ALL ??= airRows();
  const T = AIR_TABS,
    of = airKind,
    n = {};
  for (const q of AIR_ALL) n[of(q)] = (n[of(q)] || 0) + 1;
  $('airtabs').innerHTML = Object.keys(T)
    .filter((k) => n[k])
    .map((k) => `<button type="button" data-k="${k}" aria-pressed="${k === live.airTab}">${T[k]} ${n[k]}</button>`)
    .join('');
  const rows = airOrder(AIR_ALL.filter((q) => of(q) === live.airTab));
  $('airnote').textContent =
    {
      metro: 'One-way times between nearby data centers. Some are old, so we give the year.',
      seen: 'None of these is a confirmed radio service. The Japanese stations come from public records, many of them collected by the radio amateur JJ1WTL. US test licenses don’t allow a commercial service.',
      off: 'Some of these links were announced, but we couldn’t find them in service. Others are no longer listed by any operator, though some of those may still run.',
      none: 'We searched public sources in December 2026. A private link may still exist.',
    }[live.airTab] || '';
  $('airlist').innerHTML = rows.map(airRow).join('');
  $('airlist').classList.remove('all');
  $('airall').textContent = `Show all ${rows.length}`;
  $('airall').hidden = rows.length <= (innerWidth <= 560 ? 6 : 8);
  const cnt = (s) => AIR_ALL.filter((q) => q.st === s && q.k !== 'none').length;
  $('airsay').innerHTML =
    `This list holds the radio and laser links that public sources mention. In December 2026 we found ${cnt('live')} in service or announced. For ${cnt('old')} more we have only an old time.`;
  mark($('airsay'));
}
