// All radio links: how many work in this weather, and the card with their times.
import { city, MEDIA, WEATHERS, works } from '../../model/routes.ts';
import { escapeHtml, iconSvg, labeledTime, RADIO_AND_CABLE_STRIPES } from '../../text/format.ts';
import { DECK } from '../../text/pages.ts';
import { radioRows } from '../../text/tables.ts';
import type { Link, WeatherId } from '../../types.ts';
import { type RadioResult, type Region, S } from '../state.ts';
import { type Answer, firstLine } from './parts.ts';
import { WORST_CASE } from './weather.ts';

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

const STILL_WORKS: Record<WeatherId, string> = {
  clear: 'Operators sell or have announced every link shown here.',
  rain: 'Shortwave and cable still work.',
  storm: 'Towers and cable still work.',
  both: 'Only cable still works.',
};
const linksOf = ({ air }: RadioResult): Link[] => withoutRivals(air.map((r) => r.legs[0].E));

export function radioAnswer(R: RadioResult): Answer {
  const links = linksOf(R);
  const working = links.filter(worksNow).length;
  return {
    number: `<strong>${working}</strong> ${working < links.length ? `of ${links.length} ` : ''}radio links`,
    sentence: `${WORST_CASE[S.weather]} ${STILL_WORKS[S.weather]}`,
    button: 'All links',
  };
}

export function radioCard(R: RadioResult): string {
  const links = linksOf(R);
  const listed = radioRows().filter((row) => row.st === 'live' && row.k !== 'none').length;
  const regions = Object.entries(REGIONS).map(
    ([id, name]) => `<button type="button" data-g="${id}" aria-pressed="${id === S.region}">${name}</button>`,
  );
  const lists = KINDS.map(({ id, name, icon, color, line }) => {
    const all = links.filter((link) => kindOf(link) === id).sort((p, q) => p.ms - q.ms);
    const working = all.filter(worksNow).length;
    const count = working < all.length ? `${working} of ${all.length}` : all.length;
    return `<h3 class="kind">${iconSvg(icon, color)}<span>${name}<i style="background:${line}"></i></span><b>${count}</b></h3><ol class="rank air">${all.map(linkRow).join('')}</ol>`;
  });
  return `${firstLine('All links')}
  <div class="seg" id="regs" role="group" aria-label="Part of the world">${regions.join('')}</div>
  ${lists.join('')}
  <p class="note"><a href="${DECK}#air">The full list</a> has ${listed} links in service or announced, including rival lines and short links. It also has test stations, planned links and links that are gone. Private links are rarely announced.</p>`;
}
