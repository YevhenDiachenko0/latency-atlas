// The numbered list of all sources in facts.json. Every page stands there once, with one name.
import type { Source } from '../../src/types.ts';
import { type Cited, decide, type Research } from './research.ts';
import { american, tidy } from './words.ts';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Raw data files, and the page on which a reader finds the same data. */
const PAGES: [data: RegExp, page: string][] = [
  [/^(https:\/\/www\.submarinecablemap\.com)\/api\/v3\/cable\/([a-z0-9-]+)\.json$/, '$1/submarine-cable/$2'],
  [/^(https:\/\/www\.submarinecablemap\.com)\/api\/v3\/(landing-point|country)\/([a-z0-9-]+)\.json$/, '$1/$2/$3'],
  [/^https:\/\/api\.gleif\.org\/api\/v1\/lei-records\/([A-Z0-9]+)$/, 'https://search.gleif.org/#/record/$1'],
  [/^https:\/\/rtt\.retn\.net(\/api\/map\/rtt)?$/, 'https://rtt.retn.net/'],
  [/^https:\/\/latency\.seacom\.com\/api\/latency-matrix/, 'https://latency.seacom.com/'],
];

/** A public test of RIPE Atlas: its number, and the number of the test server if the address names one. */
const RIPE_DATA =
  /^https:\/\/atlas\.ripe\.net\/(?:api\/v2\/)?measurements\/(\d+)\/?(?:(?:(?:results|latest)\/?)?\?(?:probe_ids|search)=(\d+)(?=&|$))?.*$/;
const RIPE_PAGE = /^https:\/\/atlas\.ripe\.net\/measurements\/(\d+)\/(?:results\?search=(\d+))?$/;

/** The address that a reader can use. */
function pageOf(url: string): string {
  const ripe = RIPE_DATA.exec(url);
  if (ripe) return `https://atlas.ripe.net/measurements/${ripe[1]}/${ripe[2] ? `results?search=${ripe[2]}` : ''}`;
  return PAGES.reduce((address, [data, page]) => address.replace(data, page), url);
}

export interface SourceList {
  /** All sources that have a number. The number is the place in this list. */
  list: Source[];
  /** The first sources that we may use, each page once. */
  usable(cited: Cited[], most?: number): Cited[];
  /** The numbers of these sources. A new source gets the next number. */
  numbers(cited: Cited[], most?: number): number[];
}

/**
 * The first citation of each page in the records of all links, also of links that are not on the map any more.
 * Its date counts, and its title if names.json has none.
 */
function firstCitations(research: Research): Map<string, Cited> {
  const first = new Map<string, Cited>();
  for (const [id, record] of research.links) {
    const { time, others, capacity } = decide(research, record, research.decisions.get(id));
    const ofOthers = others.flatMap(({ src }) => src ?? []);
    for (const cited of [record.route.src, time?.src ?? [], ofOthers, capacity?.src ?? []].flat()) {
      const page = pageOf(tidy(cited.url));
      if (!first.has(page)) first.set(page, cited);
    }
  }
  return first;
}

export function sourceList(research: Research): SourceList {
  const { names, short, dropped } = research;
  const list: Source[] = [];
  const numberOf = new Map<string, number>();
  const first = firstCitations(research);

  /** The name of a page in names.json. A public test gets its name from its number and its date. */
  function nameOf(url: string, date: string): string | undefined {
    const [, test, server] = RIPE_PAGE.exec(url) ?? [];
    const what = names.get(`ripe:${test}`);
    if (!what) return names.get(url);
    const month = MONTHS[Number(date.slice(5, 7)) - 1] ?? '';
    return `RIPE Atlas, public ${what}, measurement ${test}${server ? `, test server ${server}` : ''}, ${month} ${date.slice(0, 4)}`;
  }

  function shortNameOf(url: string, title: string): string | undefined {
    const name = short.get(url);
    if (name) return american(name);
    if (!title.startsWith('RIPE Atlas')) return undefined;
    return title.includes('traceroute') ? 'RIPE Atlas path test' : 'RIPE Atlas test';
  }

  function add(cited: Cited): number {
    const page = pageOf(tidy(cited.url));
    const known = numberOf.get(page);
    if (known !== undefined) return known;
    const { title, date } = first.get(page) ?? cited;
    const day = tidy(date);
    const name = american(nameOf(page, day) ?? tidy(title));
    const shortName = shortNameOf(page, name);
    numberOf.set(page, list.length);
    return list.push(shortName ? [name, page, day, shortName] : [name, page, day]) - 1;
  }

  function usable(cited: Cited[], most = Number.POSITIVE_INFINITY): Cited[] {
    const pages = new Map<string, Cited>();
    for (const source of cited) {
      const page = pageOf(tidy(source.url));
      const allowed =
        /^https?:\/\//.test(page) && tidy(source.title) && !dropped.some((host) => source.url.includes(host));
      if (allowed && !pages.has(page)) pages.set(page, source);
    }
    return [...pages.values()].slice(0, most);
  }

  return { list, usable, numbers: (cited, most) => usable(cited, most).map(add) };
}
