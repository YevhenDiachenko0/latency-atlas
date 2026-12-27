// The page about one pair of cities: times, route, bad weather, links with their sources, and both markets.
import { lightRoute, ordinaryTime, route, WEATHERS } from '../../src/model/routes.ts';
import { satelliteStats } from '../../src/model/satellites.ts';
import { escapeHtml, formatKm, formatTime, labeledTime, MEDIUM_ICON } from '../../src/text/format.ts';
import { cityName, proofLabel, wayInWords } from '../../src/text/links.ts';
import { linksByName } from '../../src/text/sources.ts';
import type { Link, LinkRoute, Medium, Timed, WeatherId } from '../../src/types.ts';
import { type CityPair, WEATHER } from './data.ts';
import { footnotes, linkArticle, type Page, plain, table } from './frame.ts';
import { market } from './market.ts';

/** The routes there and back in one kind of weather. */
interface Trip {
  go: LinkRoute;
  back: LinkRoute;
}
const tripOf = ({ a, b }: CityPair, weather: WeatherId): Trip => ({
  go: route(a, b, weather),
  back: route(b, a, weather),
});

const howWeKnow = ({ legs }: LinkRoute): string =>
  legs.length > 1 ? `Sum of ${legs.length} links` : proofLabel(legs[0].E);

function howWeKnowBoth({ go, back }: Trip): string {
  const there = howWeKnow(go);
  const home = howWeKnow(back);
  return there === home ? there : `${there}, back: ${home.toLowerCase()}`;
}

/** Time there and back. It's as uncertain as the less certain of the two. */
function thereAndBack({ go, back }: Trip): string {
  const both: Timed = {
    ms: go.ms + back.ms,
    lim: go.lim || back.lim,
    est: go.est || back.est,
    sum: go.sum || back.sum,
  };
  return labeledTime(both);
}

const timeAndWay = (r: LinkRoute): string => `<b>${labeledTime(r)}</b><small>${wayInWords(r)}</small>`;

function timeTable(pair: CityPair, clear: Trip, cable: Trip): string {
  const from = escapeHtml(cityName(pair.a));
  const to = escapeHtml(cityName(pair.b));
  const light = lightRoute(pair.a, pair.b).ms;
  const rows = [
    [
      'Light limit, shortest path',
      formatTime(light),
      formatTime(light),
      formatTime(light * 2),
      'Distance and speed of light',
    ],
  ];
  if (clear.go.air || clear.back.air) {
    const { go, back } = clear;
    const label = 'Fastest in clear weather';
    rows.push([label, timeAndWay(go), timeAndWay(back), thereAndBack(clear), howWeKnowBoth(clear)]);
  }
  rows.push([
    'Fastest by cable',
    `<b>${labeledTime(cable.go)}</b>`,
    `<b>${labeledTime(cable.back)}</b>`,
    thereAndBack(cable),
    howWeKnow(cable.go),
  ]);
  const network = ordinaryTime(pair.a, pair.b);
  if (network) {
    const [ms, source, farEnd] = network;
    // A measurement that ends far from its city says little about this pair.
    if (!farEnd) {
      const oneWay = formatTime(ms / 2);
      rows.push(['An ordinary network', oneWay, oneWay, formatTime(ms), `Ordinary network, ${linksByName(source)}`]);
    }
  }
  const satellites = satelliteStats(pair.a, pair.b);
  if (satellites) {
    const oneWay = `about ${formatTime(satellites.ms)}`;
    const how = '<a href="/#space">Simulated</a>. We found no such service';
    rows.push(['Laser satellites (simulated)', oneWay, oneWay, `about ${formatTime(satellites.ms * 2)}`, how]);
  }
  const head = ['One way', `${from} to ${to}`, `${to} to ${from}`, 'There and back', 'How we know'];
  return table(head, rows, 'five');
}

function weatherTable(pair: CityPair): string {
  const from = escapeHtml(cityName(pair.a));
  const to = escapeHtml(cityName(pair.b));
  const rows = WEATHER.map((weather) => {
    const { go, back } = tripOf(pair, weather);
    return [WEATHERS[weather].n, timeAndWay(go), timeAndWay(back)];
  });
  return table(['Weather', `${from} to ${to}`, `${to} to ${from}`], rows);
}

const MEDIUM: Record<Medium, string> = { mw: 'microwave towers', hf: 'shortwave', fib: 'cable' };

/** Every link that one of the routes uses, once. */
function linksOf(pair: CityPair): string {
  const used = new Set<Link>();
  for (const direction of ['go', 'back'] as const)
    for (const weather of WEATHER) for (const leg of tripOf(pair, weather)[direction].legs) used.add(leg.E);
  return [...used]
    .map((link) => {
      const icon = `<svg class="i" aria-hidden="true"><use href="#i-${MEDIUM_ICON[link.m]}"/></svg>`;
      const medium = link.hy ? 'radio and cable' : MEDIUM[link.m];
      return linkArticle(link, `${icon}${escapeHtml(cityName(link.a))} to ${escapeHtml(cityName(link.b))}, ${medium}`);
    })
    .join('\n');
}

/** A list of pages about pairs of cities, each with its time in clear weather. */
export const pairList = (pairs: CityPair[]): string =>
  `<ul class="pairs">${pairs
    .map(
      ({ slug, name, a, b }) =>
        `<li><a href="/${slug}/">${escapeHtml(name)}</a> <span>${labeledTime(route(a, b, 'clear'))}</span></li>`,
    )
    .join('')}</ul>`;

function radioWords({ legs }: LinkRoute): string {
  if (legs.every((leg) => leg.m === 'mw')) return 'by microwave';
  if (legs.every((leg) => leg.m === 'hf')) return 'by shortwave';
  return 'by radio and cable';
}

/** What the colors in the picture mean, only for what it shows. */
function colorsInPicture({ a, b }: CityPair, { legs }: LinkRoute): string {
  const uses = (medium: Medium): boolean => legs.some((leg) => leg.m === medium || (medium === 'mw' && leg.E.hy));
  return [
    uses('mw') ? 'Pink: microwave towers.' : '',
    uses('hf') ? 'Orange: shortwave radio.' : '',
    'Blue: cable.',
    satelliteStats(a, b) ? 'Violet: laser satellites (simulated).' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function pairPage(pair: CityPair, all: CityPair[]): Page {
  const clear = tripOf(pair, 'clear');
  const cable = tripOf(pair, 'both');
  const best = clear.go;
  const byCable = `${labeledTime(cable.go)} by cable`;
  const light = lightRoute(pair.a, pair.b);
  const notes = footnotes();
  // The notes count from the top of the page.
  const lead = notes.mark(pair.lead);
  const text = pair.text.map((paragraph) => `<p>${notes.mark(paragraph)}</p>`).join('');
  // The first part of a city name stays on the line of the second one.
  const heading = escapeHtml(pair.name).replace(/(New|Hong) /g, '$1\u00a0');
  const picture = pair.picture
    ? `<figure><img src="map.jpg" width="1200" height="630" alt="${escapeHtml(pair.alt)}"><figcaption>${colorsInPicture(pair, best)}</figcaption></figure>`
    : '';
  return {
    at: pair.slug,
    title: `${pair.name} latency: ${labeledTime(best)} ${best.air ? `${radioWords(best)}, ${byCable}` : 'by cable'}`,
    description: `${pair.name}, one way: ${labeledTime(best)} ${plain(wayInWords(best))}, ${best.air ? `${byCable}, ` : ''}${formatTime(light.ms)} at the speed of light. Route, companies, data centers, bad weather and sources.`,
    crumb: pair.name,
    picture: pair.picture,
    icons: true,
    body: `<header><div><h1>${heading} latency</h1><p class="lead">${lead}</p><p><a class="go" href="/#${pair.a}-${pair.b}">Open this route on the map</a></p></div>${picture}</header>
<section><h2>Times</h2>${timeTable(pair, clear, cable)}<p class="fine">The shortest path is ${formatKm(light.len)} km long, from one data center to the other. Others in the same area can be closer together. “Under” is the operator’s upper limit. “About” means a rough figure, a time on an ordinary network, our own calculation or a sum of several links. The time an exchange needs is not included.</p></section>
<section class="text"><h2>The route</h2>${text}</section>
<section><h2>Bad weather</h2>${weatherTable(pair)}<p class="fine">Worst case: rain blocks every tower, and a solar storm blocks all shortwave.</p></section>
<section><h2>Links and sources</h2>${linksOf(pair)}</section>
<section><h2>Data centers and exchanges</h2><div class="two">${market(pair.a)}${market(pair.b)}</div></section>
<section><h2>Other routes</h2>${pairList(all.filter((other) => other !== pair))}</section>
${notes.list()}`,
  };
}
