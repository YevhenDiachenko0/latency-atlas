// News that spreads from one city: when it reaches the last city, and the card with all arrival times.
import { city } from '../../model/routes.ts';
import { escapeHtml, labeledTime } from '../../text/format.ts';
import { S, type ShockResult } from '../state.ts';
import { type Answer, bar, firstLine, mainTime } from './parts.ts';
import { RADIO_IS_OFF, WORST_CASE } from './weather.ts';

export function shockAnswer({ hits }: ShockResult): Answer {
  const last = hits[hits.length - 1];
  const from = escapeHtml(city[S.a].n);
  return {
    number: mainTime(last.r),
    sentence: `until news from ${from} reaches the last of ${hits.length} cities, ${escapeHtml(city[last.id].n)}. ${S.radio ? WORST_CASE[S.weather] : RADIO_IS_OFF}`,
    button: 'All times',
  };
}

export function shockCard({ hits, T }: ShockResult): string {
  const half = hits[Math.ceil(hits.length / 2) - 1];
  const rows = hits.map(
    ({ id, r }) =>
      `<li><button type="button" data-to="${id}"><span>${escapeHtml(city[id].n)}</span><b>${labeledTime(r)}</b><em aria-hidden="true">${bar(r, T)}</em></button></li>`,
  );
  return `${firstLine('Arrival times')}
  <div class="say"><p>The news reaches half of the ${hits.length} cities in ${labeledTime(half.r)}.</p>
  <p>The white ring shows how far light has traveled. A city lights up when the news arrives: <b class="mw">by towers</b>, <b class="hf">by shortwave</b> or <b class="fib">by cable</b>.</p></div>
  <ol class="rank">${rows.join('')}</ol>`;
}
