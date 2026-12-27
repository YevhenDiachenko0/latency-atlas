// News that spreads from one city: when it reaches the last city, and the card with all arrival times.
import { city } from '../../model/routes.ts';
import { mainTime } from '../../text/answer.ts';
import { escapeHtml, labeledTime } from '../../text/format.ts';
import type { MediumChoice } from '../../types.ts';
import { S, type ShockResult } from '../state.ts';
import { type Answer, bar, firstLine } from './parts.ts';
import { WORST_CASE, weatherFor } from './weather.ts';

const ONLY: Record<MediumChoice, string> = {
  all: '',
  mw: 'By microwave and cable only. ',
  hf: 'By shortwave and cable only. ',
  fib: 'By cable only. ',
};

export function shockAnswer({ hits, medium }: ShockResult): Answer {
  const last = hits[hits.length - 1];
  return {
    number: `${mainTime(last.r)} to all cities`,
    sentence: `${ONLY[medium]}News from ${escapeHtml(city[S.a].n)} reaches ${escapeHtml(city[last.id].n)} last. ${WORST_CASE[weatherFor(medium)]}`,
    button: 'All times',
  };
}

export function shockCard({ hits, T }: ShockResult): string {
  const half = hits[Math.ceil(hits.length / 2) - 1];
  const rows = hits.map(
    ({ id, r }) =>
      `<li><button type="button" data-to="${id}"><span>${escapeHtml(city[id].n)}</span><b>${labeledTime(r)}</b><em aria-hidden="true">${bar(r, T)}</em></button></li>`,
  );
  return `${firstLine('All times')}
  <div class="say"><p>The news reaches half of the ${hits.length} cities in ${labeledTime(half.r)}.</p>
  <p>The dashed ring shows how far light has traveled. A city lights up when the news arrives: <b class="mw">by towers</b>, <b class="hf">by shortwave</b> or <b class="fib">by cable</b>.</p></div>
  <ol class="rank">${rows.join('')}</ol>`;
}
