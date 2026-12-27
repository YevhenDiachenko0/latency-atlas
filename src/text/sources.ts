// Turns sources into links. Large sources come from facts.json by their number, all others from DATA.src by their name.
import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import type { Link, LinkFacts, ShortSource, Source } from '../types.ts';
import { esc, MONTHS } from './format.ts';

/** What the sources say about a link. Undefined until they have loaded. */
export const FX = (link: Link): LinkFacts | undefined => facts()?.links[link.key];

/** Ends a sentence with a period, if it has no other end. */
export const stop = (text: string): string => text.replace(/([^.!?”])$/, '$1.');

const DAY_AND_MONTH = new RegExp(
  `, (?:${MONTHS.join('|')})(?: \\d{1,2}(?: (?:to|and) \\d{1,2})?,)? ((?:19|20)\\d\\d)$`,
);
/** Cuts a long title to its first part and its year. The whole title stays in the tooltip and in the list of all sources. */
function shortTitle(title: string): string {
  const plain = title
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/^RIPE Atlas,? public (ping|traceroute) measurement (\d+).*$/, 'RIPE Atlas, measurement $2')
    .replace(DAY_AND_MONTH, ', $1');
  if (plain.length <= 54) return plain;
  const year = /,? ((?:19|20)\d\d)$/.exec(plain);
  const end = year ? `, ${year[1]}` : '';
  const words = year ? plain.slice(0, year.index) : plain;
  if (words.length <= 50) return words + end;
  const start = words.slice(0, 50);
  const firstPart = Math.max(start.lastIndexOf(','), start.lastIndexOf(':'));
  if (firstPart > 16) return words.slice(0, firstPart) + end;
  return `${words.slice(0, 48).replace(/\s+\S*$/, '')}…${end}`;
}

/** A link to a source. If the name is not the whole title, the title stands in the tooltip. */
export function ref(title: string, url: string, name = shortTitle(title)): string {
  const tooltip = name === title ? '' : ` title="${esc(title)}"`;
  return `<a href="${esc(url)}" target="_blank" rel="noopener"${tooltip}>${esc(name)}</a>`;
}

/** The source with this name. ripe:123:45 is one public measurement and the probe that sent the pings. */
export function srcOf(name: string): ShortSource | undefined {
  if (DATA.src[name]) return DATA.src[name];
  const ripe = /^ripe:(\d+)(?::(\d+))?$/.exec(name);
  if (!ripe) return undefined;
  const [, measurement, probe] = ripe;
  return [
    `RIPE Atlas, public ping measurement ${measurement}${probe ? `, probe ${probe}` : ''}, December 2026`,
    `https://atlas.ripe.net/measurements/${measurement}/${probe ? `results?search=${probe}` : ''}`,
  ];
}

/** Links to the sources with these names. */
export function srcs(names: string | string[] = []): string {
  return [names]
    .flat()
    .map(srcOf)
    .filter((source) => source !== undefined)
    .map(([title, url]) => ref(title, url))
    .join(', ');
}

function citation([title, url, date, name]: Source): string {
  const year = /\b(19|20)\d\d\b/.exec(date)?.[0];
  return ref(title, url, name && year ? `${name}, ${year}` : name);
}
/** Links to the sources with these numbers in facts.json. */
export function cites(ids: number[] = []): string {
  const sources = facts()?.src;
  return sources ? ids.map((id) => citation(sources[id])).join(', ') : '';
}

/** Every source of the page once: its title by its address. */
export function allSrc(): Map<string, string> {
  const measurements = Object.values(DATA.net)
    .map(([, name]) => srcOf(name))
    .filter((source) => source !== undefined);
  const titles = new Map<string, string>();
  for (const [title, url] of [...(facts()?.src ?? []), ...Object.values(DATA.src), ...measurements]) {
    if (!titles.has(url)) titles.set(url, title);
  }
  return titles;
}
