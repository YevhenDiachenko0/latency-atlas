// All links, or one kind of them: what the weather does to them, and the card with their times.
import { city, MEDIA, WEATHERS, works } from '../../model/routes.ts';
import { escapeHtml, iconSvg, labeledTime, RADIO_AND_CABLE_STRIPES } from '../../text/format.ts';
import type { LinkKind } from '../../text/links.ts';
import { DECK } from '../../text/pages.ts';
import { linkKind } from '../../text/tables.ts';
import type { Link, MediumChoice, WeatherId } from '../../types.ts';
import { type RadioResult, type Region, S } from '../state.ts';
import { type Answer, firstLine } from './parts.ts';
import { WORST_CASE, weatherFor } from './weather.ts';

interface Kind {
  id: LinkKind;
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
  { id: 'fib', name: 'Fiber-optic cable', icon: 'cable', color: MEDIA.fib.c, line: MEDIA.fib.c },
];
const REGIONS: Record<Region, string> = { world: 'World', us: 'North America', eu: 'Europe', asia: 'Asia' };

const worksNow = (link: Link): boolean => works(link, WEATHERS[S.weather]);

function linkRow(link: Link): string {
  const cities = `${escapeHtml(city[link.a].n)} to ${escapeHtml(city[link.b].n)}`;
  return `<li><button type="button" data-p="${link.a}-${link.b}" ${worksNow(link) ? '' : 'class="off"'}><span>${cities}</span><b>${labeledTime(link)}</b></button></li>`;
}

const STILL_WORKS: Record<WeatherId, string> = {
  clear: '',
  rain: 'Shortwave and cable still work.',
  storm: 'Towers and cable still work.',
  both: 'Only cable still works.',
};
const TITLES: Record<MediumChoice, string> = {
  all: 'All links',
  mw: 'Microwave links',
  hf: 'Shortwave links',
  fib: 'Cable links',
};
/** What the colors of the lines mean. */
const COLORS = `<span class="colors"><span class="mw"><i class="line"></i>Microwave</span> <span class="hf"><i class="line"></i>Shortwave</span> <span class="fib"><i class="line"></i>Cable</span></span>`;
const ON_SALE = 'Operators sell or have announced every link shown here.';

/** What the colors mean, what the links have in common, or what the weather does to them. */
function sentence({ medium }: RadioResult): string {
  const weather = weatherFor(medium);
  if (medium === 'fib') {
    const undisturbed = S.weather === 'clear' ? '' : ' Weather doesn’t disturb the light in them.';
    return `Cables connect all cities on the map.${undisturbed}`;
  }
  if (weather !== 'clear') return `${WORST_CASE[weather]} ${medium === 'all' ? STILL_WORKS[weather] : ''}`.trim();
  if (medium === 'hf') return ON_SALE;
  if (medium === 'all') return COLORS;
  return `Some are part cable. ${ON_SALE}`;
}

export function radioAnswer(R: RadioResult): Answer {
  return {
    number: `<strong>${TITLES[R.medium]}</strong>`,
    sentence: sentence(R),
    button: 'List',
  };
}

const headingOf = ({ name, icon, color, line }: Kind): string =>
  `<h3 class="kind">${iconSvg(icon, color)}<span>${name}<i style="background:${line}"></i></span></h3>`;

const CABLE_NOTE = `<p class="note"><a href="${DECK}#links">The sources</a> name every cable with its time and path.</p>`;
const RADIO_NOTE = `<p class="note"><a href="${DECK}#air">The full list of radio links</a> also has rival lines, short links, test stations, planned links and links that are gone. Private links are rarely announced.</p>`;

export function radioCard({ links, medium }: RadioResult): string {
  const regions = Object.entries(REGIONS).map(
    ([id, name]) => `<button type="button" data-g="${id}" aria-pressed="${id === S.region}">${name}</button>`,
  );
  const lists = KINDS.map((kind) => {
    const these = links.filter((link) => linkKind(link) === kind.id).sort((p, q) => p.ms - q.ms);
    if (!these.length) return '';
    // All cables would be too many here.
    const rows = kind.id === 'fib' ? CABLE_NOTE : `<ol class="rank air">${these.map(linkRow).join('')}</ol>`;
    return headingOf(kind) + rows;
  });
  return `${firstLine('List')}
  <div class="seg" id="regs" role="group" aria-label="Part of the world">${regions.join('')}</div>
  ${medium === 'fib' ? '' : '<p class="rows">A row opens the fastest route between the two cities. It can use another link.</p>'}${lists.join('')}${medium === 'fib' ? '' : RADIO_NOTE}`;
}
