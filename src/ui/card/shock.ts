// The card of news that spreads from one city: when it reaches half of the cities and the last one, and all arrival times.
import { city } from '../../model/routes.ts';
import { esc, num, rough, tm, up } from '../../text/format.ts';
import type { LinkRoute } from '../../types.ts';
import { S, type ShockResult } from '../state.ts';
import { bar, beforeNumber, detailsButton } from './parts.ts';
import { weatherList } from './weather.ts';

function within(time: LinkRoute): string {
  if (time.lim) return 'in under';
  return rough(time) ? 'in about' : 'in';
}

export function shockCard({ hits, T }: ShockResult): string {
  const last = hits[hits.length - 1];
  const half = hits[Math.ceil(hits.length / 2) - 1];
  const rows = hits.map(
    ({ id, r }) =>
      `<li><button type="button" data-to="${id}"><span>${esc(city[id].n)}</span><b>${tm(r)}</b><em>${bar(r, T)}</em></button></li>`,
  );
  return `<div class="lead"><p class="big dup">${beforeNumber(last.r)}<b>${num(up(last.r))[0]}</b> ms</p><p class="dup">until news from ${esc(city[S.a].n)} reaches the last of ${hits.length} cities, ${esc(city[last.id].n)}. It reaches half of them ${within(half.r)} ${num(up(half.r)).join(' ')}.</p><p>The white ring shows how far light has traveled. A city lights up when the news arrives: <b class="mw">by towers</b>, <b class="hf">by shortwave</b> or <b class="fib">by cable</b>.</p></div>
  ${weatherList()}
  <div class="deep"><h3>Arrival times</h3><ol class="rank">${rows.join('')}</ol></div>${detailsButton()}`;
}
