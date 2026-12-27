// The card of all radio links: how many work in this weather, and their times.
import { city, MEDIA, WEATHERS, works } from '../../model/routes.ts';
import { escapeHtml, iconSvg, labeledTime, RADIO_AND_CABLE_STRIPES } from '../../text/format.ts';
import { DECK } from '../../text/pages.ts';
import { radioRows } from '../../text/tables.ts';
import type { Link } from '../../types.ts';
import { type RadioResult, type Region, S } from '../state.ts';
import { closeButton } from './parts.ts';
import { weatherList } from './weather.ts';

interface Kind {
  id: 'mw' | 'hf' | 'hy';
  name: string;
  icon: string;
  /** Color of the icon and background of the line below the name. */
  color: string;
  line: string;
}
const KINDS: Kind[] = [
  { id: 'mw', name: 'Microwave towers', icon: 'tower', color: MEDIA.mw.c, line: MEDIA.mw.c },
  { id: 'hf', name: 'Shortwave radio', icon: 'wave', color: MEDIA.hf.c, line: MEDIA.hf.c },
  { id: 'hy', name: 'Radio and cable', icon: 'cable', color: MEDIA.fib.c, line: RADIO_AND_CABLE_STRIPES },
];
const REGIONS: Record<Region, string> = { world: 'World', us: 'North America', eu: 'Europe', asia: 'Asia' };

const kindOf = (link: Link) => (link.hy ? 'hy' : link.m);
const worksNow = (link: Link): boolean => works(link, WEATHERS[S.weather]);

/** One link for each pair of cities and kind of radio. Rival lines are only in the full list. */
function withoutRivals(links: Link[]): Link[] {
  const seen = new Set<string>();
  return links.filter((link) => {
    const key = `${link.a}-${link.b}-${kindOf(link)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function linkRow(link: Link): string {
  const cities = `${escapeHtml(city[link.a].n)} to ${escapeHtml(city[link.b].n)}`;
  return `<li><button type="button" data-p="${link.a}-${link.b}" ${worksNow(link) ? '' : 'class="off"'}><span>${cities}</span><b>${labeledTime(link)}</b></button></li>`;
}

export function radioCard({ air }: RadioResult): string {
  const links = withoutRivals(air.map((r) => r.legs[0].E));
  const working = links.filter(worksNow);
  const blocked = links.length - working.length;
  const listed = radioRows().filter((row) => row.st === 'live' && row.k !== 'none').length;
  const about = blocked
    ? `${blocked} of ${links.length} are blocked in this weather.`
    : `<span class="dup">Operators sell or announced these links.</span> <a href="${DECK}#air">The full list</a> has ${listed}, including rival lines and short links. Private links are rarely announced.`;
  const regions = Object.entries(REGIONS).map(
    ([id, name]) => `<button type="button" data-g="${id}" aria-pressed="${id === S.region}">${name}</button>`,
  );
  const kinds = KINDS.map(({ id, name, icon, color, line }) => {
    const count = working.filter((link) => kindOf(link) === id).length;
    return `<li>${iconSvg(icon, color)}<span>${name}<i style="background:${line}"></i></span><b>${count}</b></li>`;
  });
  const lists = KINDS.map(({ id, name }) => {
    const rows = links.filter((link) => kindOf(link) === id).sort((p, q) => p.ms - q.ms);
    return `<h3>${name}</h3><ol class="rank air">${rows.map(linkRow).join('')}</ol>`;
  });
  return `<div class="lead"><p class="big"><b>${working.length}</b> radio links${blocked ? ' still work' : ''}</p><p>${about}</p></div>
  <div class="seg" id="regs" role="group" aria-label="Part of the world">${regions.join('')}</div>
  <ul class="kinds">${kinds.join('')}</ul>
  ${weatherList()}
  ${lists.join('')}<p class="note"><a href="${DECK}#air">The full list</a> also has test stations, planned links and links that are gone.</p>${closeButton}`;
}
