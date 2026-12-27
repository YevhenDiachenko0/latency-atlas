// Everything the atlas knows about a pair of cities, as plain text with the addresses of the sources. It helps to write pages/pairs.json.
//   node tools/pair.ts nyc-lon chi-nyc    prints these pairs
//   node tools/pair.ts                    prints the names of all remarks that a text can cite as {name}
// test/pairs.test.ts compares every number in pages/pairs.json with this text.
import { allLinks, city, lightRoute, noteOf, ordinaryTime, route, WEATHERS } from '../src/model/routes.ts';
import { satelliteStats } from '../src/model/satellites.ts';
import { formatKm, formatTime, labeledTime } from '../src/text/format.ts';
import { cityName, linkEvidence, proofLabel, wayInWords } from '../src/text/links.ts';
import type { Link, WeatherId } from '../src/types.ts';
import { type PairText, sources, WEATHER } from './pages/data.ts';
import { plain } from './pages/frame.ts';

/** HTML as lines of text. A link becomes its words and its address in brackets. */
const asText = (html: string): string =>
  plain(
    html
      .replace(/<\/dt>/g, ': ')
      .replace(/<\/b>(?=\S)/g, ' ')
      .replace(/<\/(div|li|p)>/g, '\n')
      .replace(/<a href="([^"]+)"[^>]*>([^<]*)<\/a>/g, '$2 [$1]'),
  );

function limits(a: string, b: string): string {
  const light = lightRoute(a, b);
  const satellites = satelliteStats(a, b);
  const network = ordinaryTime(a, b);
  const parts = [
    `Straight distance ${formatKm(light.len)} km. Light limit ${formatTime(light.ms)} one way.`,
    satellites
      ? `Simulated satellites about ${formatTime(satellites.ms)}.`
      : 'No satellites: the trip is shorter than 1,000 km.',
  ];
  if (network) {
    const [ms, , farEnd] = network;
    const remark = farEnd ? ` (${farEnd})` : '';
    parts.push(`An ordinary network needs ${formatTime(ms / 2)} one way, ${ms} ms there and back${remark}.`);
  }
  return parts.join(' ');
}

function routeLine(from: string, to: string, weather: WeatherId): string {
  const fastest = route(from, to, weather);
  const legs = fastest.legs.map(({ E, ms }) => `${E.key}: ${labeledTime({ ...E, ms })}, ${proofLabel(E)}`);
  const name = `${city[from].n} to ${city[to].n}, ${WEATHERS[weather].n.toLowerCase()}`;
  return `${name}: ${labeledTime(fastest)} ${plain(wayInWords(fastest))} [${legs.join(' + ')}]`;
}

const linkText = (link: Link, heading: string): string =>
  `\n## ${heading}, ${labeledTime(link)}, ${proofLabel(link)}\nCard: ${link.op ?? ''}\n${asText(linkEvidence(link, false)).trim()}`;

function cityText(id: string): string {
  const c = city[id];
  const hours = c.open ? `${c.open} to ${c.close}, local time` : '';
  return `
## ${c.n}
${c.mk ?? ''} ${hours}. ${c.more ?? ''}
Data centers: ${c.dc.map((exchange) => exchange.join(' at ')).join('; ')}
Firms with an office: ${c.firms.join(', ')}`;
}

/** The whole text about one pair. */
export function factSheet(a: string, b: string): string {
  const lines = [`# ${city[a].n} to ${city[b].n} (${a}-${b})`, limits(a, b)];
  const used = new Set<Link>();
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    for (const weather of WEATHER) {
      lines.push(routeLine(from, to, weather));
      for (const leg of route(from, to, weather).legs) used.add(leg.E);
    }
  }
  const note = noteOf(a, b);
  if (note) lines.push(`Remark on the page: ${asText(note[0])}`);
  for (const link of used) lines.push(linkText(link, `Link ${link.key}: ${cityName(link.a)} to ${cityName(link.b)}`));
  const joins = (link: Link) => (link.a === a && link.b === b) || (link.a === b && link.b === a);
  for (const link of allLinks)
    if (joins(link) && !used.has(link)) lines.push(linkText(link, `Also between them: ${link.key}`));
  return [...lines, cityText(a), cityText(b)].join('\n');
}

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const NUMBER_WITH_UNIT = /\d[\d,]*(?:\.\d+)?(?=[\s\u00a0]*(?:ms|µs|km|kbit|Mbit|Gbit|Tbit|%))/g;
const toNumber = (number: string): number => Number(number.replace(/,/g, ''));

/** Does the data hold this number? After "about" and "under" it may be rounded. */
function isKnown(number: string, before: string, known: number[]): boolean {
  const value = toNumber(number);
  const decimals = number.split('.')[1]?.length ?? 0;
  const mayBeRounded = decimals < 2 && /about|under/.test(before);
  const tolerance = mayBeRounded ? (decimals ? 0.05 : 0.5) : 0;
  return known.some((other) => Math.abs(other - value) <= tolerance + 1e-9);
}

/** Every number with a unit in the text about a pair that stands neither in the data nor in a remark that the text cites. */
export function unknownNumbers(pair: PairText): string[] {
  const text = [pair.lead, ...pair.text].join(' ');
  const cited = [...text.matchAll(/\{([a-z0-9:.-]+)\}/g)].map(([, id]) => sources.fact[id]?.[0] ?? '');
  const facts = [factSheet(pair.a, pair.b), ...cited].join(' ');
  const known = (facts.match(NUMBER) ?? []).map(toNumber);
  return [...text.matchAll(NUMBER_WITH_UNIT)]
    .filter(({ 0: number, index }) => !isKnown(number, text.slice(Math.max(0, index - 14), index), known))
    .map(({ 0: number, index }) => `${number} in “${text.slice(Math.max(0, index - 50), index + 40)}”`);
}

if (import.meta.main) {
  const pairs = process.argv.slice(2);
  for (const pair of pairs) {
    const [a, b] = pair.split('-');
    if (!city[a] || !city[b]) throw new Error(`${pair} is not a pair of cities, such as nyc-lon`);
    console.log(`${factSheet(a, b)}\n`);
  }
  if (!pairs.length)
    for (const [id, [remark]] of Object.entries(sources.fact)) if (remark) console.log(`{${id}} ${asText(remark)}`);
}
