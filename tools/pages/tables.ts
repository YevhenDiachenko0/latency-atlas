// The pages with the full tables: all times, all data centers, all radio links and all cable links.
import { DATA } from '../../src/data/index.ts';
import { lightRoute, route, usedLinks } from '../../src/model/routes.ts';
import { satelliteStats } from '../../src/model/satellites.ts';
import { escapeHtml, labelBefore, labeledTime, printedMs } from '../../src/text/format.ts';
import { bandwidthScope, cityName, formatBandwidth, proofLabel, wayInWords } from '../../src/text/links.ts';
import { factsOf } from '../../src/text/sources.ts';
import {
  LINK_ORDERS,
  linkKind,
  RADIO_TABS,
  radioRowHtml,
  radioRows,
  radioTab,
  sortRadioRows,
} from '../../src/text/tables.ts';
import type { City, Link, LinkRoute, Medium } from '../../src/types.ts';
import { keepUnits } from '../units.ts';
import { type CityPair, sources, WEATHER } from './data.ts';
import { csv, linkArticle, once, type Page, plain } from './frame.ts';
import { market } from './market.ts';
import { pairList } from './pair-page.ts';

const regions = [...new Set(DATA.cities.map((c) => c.r))];
const citiesIn = (region: string): City[] => DATA.cities.filter((c) => c.r === region);
/** All cities, region by region. */
const cities = regions.flatMap(citiesIn);

const threeDecimals = (ms: number | undefined): string => ms?.toFixed(3) ?? '';
/** Three decimals say too much about a long time. */
const shortTime = (ms: number): string => (ms < 9.95 ? ms.toFixed(1) : String(Math.round(ms)));

// ---------- all times

/** The medium that carries the message for most of the time. */
function mainMedium({ legs }: LinkRoute): Medium {
  const time: Record<Medium, number> = { mw: 0, hf: 0, fib: 0 };
  for (const leg of legs) time[leg.m] += leg.ms;
  return legs.reduce((main, leg) => (time[leg.m] > time[main] ? leg.m : main), legs[0].m);
}

function timesCsv(): string {
  const head = ['from', 'to', 'clear_ms', 'clear_label', 'clear_route', 'rain_ms', 'solar_storm_ms'];
  const rows = [[...head, 'rain_and_storm_ms', 'light_ms', 'satellites_simulated_ms']];
  for (const from of cities) {
    for (const to of cities) {
      if (from === to) continue;
      const [clear, ...badWeather] = WEATHER.map((weather) => route(from.id, to.id, weather));
      rows.push([
        from.n,
        to.n,
        threeDecimals(clear.ms),
        labelBefore(clear).trim() || 'exact',
        plain(wayInWords(clear)),
        ...badWeather.map((r) => threeDecimals(r.ms)),
        threeDecimals(lightRoute(from.id, to.id).ms),
        threeDecimals(satelliteStats(from.id, to.id)?.ms),
      ]);
    }
  }
  return csv(rows);
}

function timesTable(): string {
  const head = cities.map((to) => `<th scope="col"><span>${escapeHtml(to.n)}</span></th>`);
  const rows = cities.map((from) => {
    const cells = cities.map((to) => {
      if (from === to) return '<td></td>';
      const fastest = route(from.id, to.id, 'clear');
      return `<td class="${mainMedium(fastest)}">${shortTime(fastest.ms)}</td>`;
    });
    return `<tr><th scope="row">${escapeHtml(from.n)}</th>${cells.join('')}</tr>`;
  });
  return `<table class="big"><thead><tr><th scope="col">From</th>${head.join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

export function timesPage(pairs: CityPair[]): Page {
  return {
    at: 'times',
    title: `Latency between cities: one-way times for ${cities.length} financial centers`,
    description: `Table of one-way latency between ${cities.length} trading cities, from New York, London and Frankfurt to Tokyo and Singapore, by microwave, shortwave and cable, as a table and as a CSV file.`,
    crumb: 'Times',
    csv: { file: 'latency-times.csv', text: timesCsv() },
    icons: true,
    body: `<header><div><h1>Latency between ${cities.length} cities</h1><p class="lead">The fastest one-way time we know for each pair, in milliseconds, in clear weather. Rows are the start, columns the end. Trading firms keep their own networks secret, and some may be faster.</p><p><a class="go" href="latency-times.csv" download>Download as CSV</a></p></div></header>
<section class="wide"><p class="key"><span class="mw">Microwave</span><span class="hf">Shortwave</span><span class="fib">Cable</span> The color shows what carries the message for most of the time.</p><div class="scroll tall">${timesTable()}</div><p class="fine">The CSV file also holds the times in bad weather, the limit set by light, and the label of each time: exact, under (an operator’s limit) or about (calculated, rounded or our own sum).</p></section>
<section><h2>Routes in detail</h2>${pairList(pairs)}</section>`,
  };
}

// ---------- data centers

export function dataCentersPage(): Page {
  const told = new Set<string>();
  const withExchange = cities.filter((c) => c.dc.length);
  const sections = regions.map((region) => {
    const here = withExchange.filter((c) => c.r === region);
    if (!here.length) return '';
    return `<section><h2>${escapeHtml(region)}</h2><div class="two">${here.map((c) => market(c.id, told)).join('')}</div></section>`;
  });
  return {
    at: 'data-centers',
    title: `Stock exchange data center locations in ${withExchange.length} cities`,
    description: `Where exchanges run their computers: the data centers of NYSE, Nasdaq, CME, the London Stock Exchange, Euronext, Eurex, Tokyo and others in ${withExchange.length} cities, with trading hours, firms and sources.`,
    crumb: 'Data centers',
    icons: true,
    body: `<header><div><h1>Stock exchange data centers</h1><p class="lead">Exchanges run their computers in data centers, often outside the city. Trading firms rent space in the same building, because every meter of cable costs about 5 nanoseconds.</p></div></header>${sections.join('')}`,
  };
}

// ---------- all links

const inOrder = (links: Link[]): Link[] => [...links].sort(LINK_ORDERS.top);
const cables = inOrder(usedLinks.filter((link) => linkKind(link) === 'fib'));
const radioLinks = inOrder(usedLinks.filter((link) => linkKind(link) !== 'fib'));
const ends = (link: Link): string => `${escapeHtml(cityName(link.a))} to ${escapeHtml(cityName(link.b))}`;

const MEDIUM: Record<Medium, string> = { mw: 'microwave', hf: 'shortwave', fib: 'cable' };

function linksCsv(): string {
  const rows = [['from', 'to', 'medium', 'one_way_ms', 'label', 'carried_by', 'bandwidth', 'bandwidth_of', 'sources']];
  for (const link of inOrder(usedLinks)) {
    const known = factsOf(link);
    const addresses = once(known?.t?.s, known?.s, known?.b?.s).map((id) => sources.src[id][1]);
    rows.push([
      cityName(link.a),
      cityName(link.b),
      link.hy ? 'radio and cable' : MEDIUM[link.m],
      threeDecimals(printedMs(link)),
      proofLabel(link),
      keepUnits(known?.n || link.op || ''),
      formatBandwidth(link),
      bandwidthScope(link),
      addresses.join(' '),
    ]);
  }
  return csv(rows);
}

export function cableLinksPage(): Page {
  const index = cables.map((link, i) => `<a href="#l${i}">${ends(link)} <span>${labeledTime(link)}</span></a>`);
  const articles = cables.map((link, i) => linkArticle(link, ends(link), `l${i}`));
  return {
    at: 'cable-links',
    title: `Undersea and land cable latency: ${cables.length} links between cities`,
    description: `One-way latency of ${cables.length} fiber-optic links between trading cities, with the cable or company, the path, the bandwidth and the sources, as a list and as a CSV file.`,
    crumb: 'Cable links',
    csv: { file: 'latency-links.csv', text: linksCsv() },
    body: `<header><div><h1>Cable latency between cities</h1><p class="lead">${cables.length} fiber-optic links on land and under the sea, with the one-way time, the cable or the company, the bandwidth and the sources. Light in glass covers about 204 km per millisecond.</p><p><a class="go" href="latency-links.csv" download>Download all links as CSV</a></p></div></header><section><h2>Links</h2><nav class="index" aria-label="Links on this page">${index.join('')}</nav>${articles.join('\n')}</section>`,
  };
}

/** On the main page the name of a radio link is a button that shows its route on the map. Here it's only a name. */
const withoutButton = (row: string): string =>
  row.replace(/<button type="button" data-p="[^"]+">([^<]*)<\/button>/, '<b>$1</b>');

/** Radio links that no route uses, one section for each tab of the list on the main page. */
function otherRadioLinks(): string {
  const others = radioRows().filter((row) => !('r' in row && row.r));
  const sections = Object.entries(RADIO_TABS).map(([kind, title]) => {
    const inTab = others.filter((row) => radioTab(row) === kind);
    if (!inTab.length) return '';
    const items: string[] = sortRadioRows(inTab).map(radioRowHtml);
    return `<section><h2>${escapeHtml(title)}</h2><ul class="air">${items.map(withoutButton).join('')}</ul></section>`;
  });
  return sections.join('');
}

export function radioLinksPage(): Page {
  const articles = radioLinks.map((link) => linkArticle(link, ends(link)));
  return {
    at: 'radio-links',
    title: `Microwave towers and shortwave radio for trading: ${radioLinks.length} routes with sources`,
    description:
      'Radio links that carry trading data: microwave towers, shortwave and millimeter waves, with one-way latency, operators such as McKay Brothers, Anova and Raft, bandwidth and sources.',
    crumb: 'Radio links',
    icons: true,
    body: `<header><div><h1>Radio links for trading</h1><p class="lead">Radio is faster than cable, because radio waves travel about 47% faster through air than light travels through glass. We found these links in public sources and checked them in December 2026.</p></div></header><section><h2>Links between cities</h2>${articles.join('\n')}</section>${otherRadioLinks()}`,
  };
}
