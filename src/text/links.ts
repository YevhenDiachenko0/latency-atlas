// Turns links and routes into words: how a time is known, how it was calculated, how much fits through, and the way of a message.
import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import { AIR, GLASS } from '../model/geometry.ts';
import { city, DETOUR } from '../model/routes.ts';
import type { CrossCheck, Link, LinkFacts, LinkLeg, LinkRoute, Medium, Timed, TimeFact } from '../types.ts';
import { esc, fmt, kmf, kmq, month, rough } from './format.ts';
import { cites, FX, srcs, stop } from './sources.ts';

// ---------- how a time is known

export type Proof = 'Calculated' | 'Ordinary network' | 'Rough figure' | 'Upper limit' | 'Published';
/** The label of a time. */
export function proof(time: Timed): Proof {
  if (time.est) return 'Calculated';
  if (time.ord) return 'Ordinary network';
  if (time.qt) return 'Rough figure';
  return time.lim ? 'Upper limit' : 'Published';
}

/** The calculation behind a time that nobody publishes. */
function calculation(link: Link): string {
  if (link.m === 'fib') return cableCalculation(link);
  const result = `÷ ${AIR.toFixed(1)} km per ms = ${fmt(link.ms)}`;
  if (link.k) return `${kmq(link.geo)} km from tower to tower × ${link.k} for the small bends in between ${result}`;
  const reason = link.m === 'mw' ? 'for the bends in the line of towers' : 'for the way up to the ionosphere and down';
  return `${kmq(link.geo)} km straight × ${DETOUR[link.m]} ${reason} ${result}`;
}
function cableCalculation(link: Link): string {
  const speed = `${GLASS.toFixed(1)} km per ms`;
  const result = `÷ ${speed} = ${fmt(link.ms)}`;
  const shareAtSea = link.sea ?? 0;
  const ends = link.land ? ` + ${kmq(link.land)} km on land × ${DETOUR.land}` : '';
  if (link.cab) {
    const cable = `${kmq(link.cab)} km of ${shareAtSea > 0.5 ? 'sea ' : ''}cable, its published length,`;
    return ends ? `(${cable}${ends}) ${result}` : `${cable} ${result}`;
  }
  if (link.cabms) {
    return `(${link.cabms} ms for the sea cable, as its owner publishes it, × ${speed}${ends}) ${result}`;
  }
  if (link.k) return `${kmq(link.geo)} km along the drawn path × ${link.k} for the detour ${result}`;
  const atSea = link.geo * shareAtSea;
  const onLand = link.geo - atSea;
  const parts: string[] = [];
  if (atSea > 0.5) parts.push(`${kmq(atSea)} km at sea × ${DETOUR.sea}`);
  if (onLand > 0.5) parts.push(`${kmq(onLand)} km on land × ${DETOUR.land}`);
  return `${parts.length > 1 ? `(${parts.join(' + ')})` : parts[0]} ${result}`;
}

/** Is this the time of the link, apart from rounding? */
const fits = (ms: number, link: Link): boolean => Math.abs(ms - link.ms) <= Math.max(0.012, link.ms * 0.01);

/** The cross-check that really gives the number shown, when the main quote gives another one. */
function decidingCheck(link: Link): CrossCheck | undefined {
  const known = FX(link);
  const fact = known?.t;
  if (link.est || !fact?.ms || fact.n || fits(fact.ms, link)) return undefined;
  return known?.c?.find(([ms]) => fits(ms, link));
}

/** The words that the source prints, and our remark. */
function asPrinted(fact: TimeFact): string {
  if (!fact.p) return esc(fact.x);
  const quote = `“${esc(fact.p.replace(/[“”"]/g, ''))}”`;
  if (fact.x) return `${quote} (${esc(fact.x)})`;
  // RTT and RTD are short for a time there and back. If nothing else explains them, we do.
  const unexplained = /^(?!.*round.trip).*RT[DT]\b/i.test(fact.p) && !/there and back/.test(fact.e);
  return unexplained ? `${quote} (there and back)` : quote;
}
function isThereAndBack(fact: TimeFact): boolean {
  const words = fact.p + (fact.x ?? '');
  return !/one.?way/i.test(words) && /round.?trip|RTT|RTD|RT Delay|two-way|there and back/i.test(words);
}

/** The label of a time as the start of a sentence. */
function proofInWords(link: Link, date = ''): string {
  const label = proof(link);
  if (label === 'Ordinary network') return 'Measured on an ordinary network';
  if (label !== 'Upper limit') return label;
  const year = /^\d{4}/.exec(date)?.[0];
  return `The operator ${year && year < '2025' ? 'gave' : 'gives'} only an upper limit`;
}

/** How the time of a link is known, with its source. */
export function timeOf(link: Link): string {
  if (link.est) return `Calculated, because no operator publishes an exact time: ${calculation(link)}.`;
  const fact = FX(link)?.t;
  const label = proofInWords(link, fact?.d);
  const from = fact?.s.length ? cites(fact.s) : srcs(link.src);
  if (!fact) return `${label}. ${from}`;
  if (fact.n) return `${label}: ${stop(esc(fact.n))} ${from}`;
  const check = decidingCheck(link);
  if (check) {
    const [, words, source] = check;
    return `${label}: ${stop(esc(words))} That’s ${fmt(link.ms)} one way. ${cites([source])}`;
  }
  const words = asPrinted(fact);
  const said = [words, esc(fact.e), month(fact.d)].filter(Boolean).join(', ');
  const time = fact.ms < 0.995 ? fmt(fact.ms) : `${Number(fact.ms.toFixed(3))} ms`;
  const half = fact.ms && isThereAndBack(fact) && fits(fact.ms, link) ? ` Half of that is ${time} one way.` : '';
  return `${label}${words ? `: ${said}` : ''}.${half} ${from}`;
}

/** Other known times for the same link. The words lead to the source. */
function otherTimes(link: Link, known: LinkFacts): string {
  const deciding = decidingCheck(link);
  const times = (known.c ?? [])
    .filter((check) => check !== deciding)
    .map(([ms, words, source]) => ({ ms, words: esc(words), source }));
  // The time of the main quote is one of the others when a cross-check gives the number shown.
  if (deciding && known.t) {
    const { ms, e, s } = known.t;
    times.push({ ms, words: asPrinted(known.t) + (e ? `, ${esc(e)}` : ''), source: s[0] });
  }
  if (!times.length) return '';
  const rows = times.map(({ ms, words, source }) => {
    return `<li><b>${fmt(ms)}</b><span>${linkedWords(stop(words), source)}</span></li>`;
  });
  return `<ul class="oth" aria-label="Other known times, one way">${rows.join('')}</ul>`;
}
/** A quote becomes a link as a whole, all other words up to the first comma. */
function linkedWords(words: string, source: number): string {
  const found = facts()?.src[source];
  if (!found) return words;
  const [title, url] = found;
  const start = words.startsWith('“') ? words : (/^[^,]{3,60}(?=,)/.exec(words)?.[0] ?? words.replace(/\.$/, ''));
  return `<a href="${esc(url)}" target="_blank" rel="noopener" title="${esc(title)}">${start}</a>${words.slice(start.length)}`;
}

// ---------- how much fits through

const BITS: Record<string, number> = { 'kbit/s': 1e3, 'Mbit/s': 1e6, 'Gbit/s': 1e9, 'Tbit/s': 1e12 };
/** Bits per second, or 0 if nobody publishes a figure. */
export function bits(link: Link): number {
  const bandwidth = FX(link)?.b;
  return bandwidth ? bandwidth.v * (BITS[bandwidth.u] ?? 0) : 0;
}
/** The bandwidth as printed, such as "10 Gbit/s". */
export function rate(link: Link): string {
  const bandwidth = FX(link)?.b;
  return bandwidth?.v ? `${bandwidth.v.toLocaleString('en-GB')} ${bandwidth.u}` : '';
}

/** Words of a source and what we write in the list of links. The first line that fits counts. */
const COVERS: [words: RegExp, label: string][] = [
  [/another company/, 'another company’s line'],
  [/another cable/, 'another cable'],
  [/possible cable/, 'one possible cable'],
  [/whole network/, 'one network'],
  [/whole cable/, 'whole cable'],
  [/pair/, 'one fiber pair'],
  [/wavelength|one channel/, 'one color of light'],
  [/radio channel/, 'one radio channel'],
  [/service|customer/, 'one customer'],
  [/one line/, 'one line'],
  [/backbone/, 'one carrier'],
  [/one fib(re|er)/, 'one fiber'],
  [/branch/, 'one branch'],
  [/section/, 'one section'],
  [/routes/, 'one of two routes'],
];
/** What the bandwidth is for, in a few words. */
export function bwOf(link: Link): string {
  const covered = FX(link)?.b?.o ?? '';
  return COVERS.find(([words]) => words.test(covered))?.[1] ?? '';
}
/** The same as a part of a sentence. */
const coveredInWords = (covered: string): string =>
  covered
    .replace(/lit\b/, 'in use')
    .replace(/^(service on sale|one customer)(?=,|$)/, 'for one customer')
    .replace(/^service on sale until/, 'for one customer, sold until')
    .replace('service on sale', 'line for one customer')
    .replace(/^radio channel/, 'one radio channel')
    .replace(/^one wavelength/, 'one color of light')
    .replace(/, first design$/, ', as first designed')
    .replace(
      /^(.+), design$/,
      (_, what: string) => `design capacity of ${/^(whole|Karachi)/.test(what) ? 'the ' : ''}${what}`,
    );

// ---------- the evidence for one link

/** What to say about a link that is part radio, part cable. */
export const mixed = (link?: { hy?: number }): string =>
  (link?.hy ?? 0) > 1 ? 'Probably part radio, part cable' : 'Part radio, part cable';

const row = (term: string, text: string): string => (text ? `<div><dt>${term}</dt><dd>${text}</dd></div>` : '');

function pathOf(known: LinkFacts): string {
  let length = '';
  if (known.l) length = ` ${esc(known.l)}`;
  else if (known.km) length = ` Length ${kmf(known.km)} km.`;
  const since = known.y ? ` In service since ${esc(known.y)}.` : '';
  return `${stop(esc(known.r))}${length}${since} ${cites(known.s)}`;
}

function bandwidthOf(link: Link, known: LinkFacts): string {
  const bandwidth = known.b;
  if (!bandwidth) return '';
  const covered = bandwidth.o ? `, ${esc(coveredInWords(bandwidth.o))}` : '';
  const figure = bandwidth.v ? `<b>${rate(link)}</b>${covered}. ` : '';
  return `${figure}${stop(esc(bandwidth.x))} ${cites(bandwidth.s)}`;
}

/** Four answers about one link: how its time is known, where it runs, how much fits through, and what others say. With `fold` the last one is closed at first. */
export function prov(link: Link, fold = false): string {
  const known = FX(link);
  if (!known) return `<dl class="prov">${row('Time', timeOf(link))}</dl>`;
  const others = otherTimes(link, known);
  const count = known.c?.length ?? 0;
  let last = row('Other times', others);
  if (fold && others) {
    const title = count > 1 ? `${count} other known times` : 'Another known time';
    last = `<details class="chk"><summary>${title}</summary>${others}</details>`;
  }
  return `<dl class="prov">${row('Time', timeOf(link))}${row('Path', pathOf(known))}${row('Bandwidth', bandwidthOf(link, known))}${last}</dl>`;
}

// ---------- names and words for a route

/** Name of a city or of a place where cables meet. */
export const cityName = (id: string): string => city[id]?.n || DATA.nodes[id][2];

/** How far radio is ahead of cable. "At least" only when the radio figure is an upper limit and the cable figure is exact. */
export function lead(radio: Timed, cable: Timed, ms: number): string {
  if (rough(radio) || rough(cable) || cable.lim) {
    const atMost = cable.lim && !rough(cable) && !radio.lim;
    return (atMost ? 'up to ' : 'about ') + (ms < 1 ? fmt(ms) : `${ms.toFixed(1)} ms`);
  }
  if (!radio.lim) return fmt(ms);
  const stepsPerMs = ms < 9.995 ? 100 : 10;
  return `at least ${fmt(Math.floor(ms * stepsPerMs + 1e-6) / stepsPerMs)}`;
}

const NAME: Record<Medium, string> = { mw: 'microwave', hf: 'shortwave', fib: 'cable' };
/** What carries the message, in order: "microwave, then cable". */
export function byWay({ legs }: LinkRoute): string {
  if (legs.some((leg) => leg.E.hy)) {
    const certain = legs.some((leg) => leg.m !== 'fib' || leg.E.hy === 1);
    return `${certain ? '' : 'probably '}part radio, part cable`;
  }
  return legs
    .map((leg) => NAME[leg.m])
    .filter((name, i, all) => name !== all[i - 1])
    .join(', then ');
}

const CARRIER: Record<Medium, string> = { mw: 'towers', hf: 'shortwave', fib: 'cable' };
function carrierOf({ m, E }: LinkLeg): string {
  if (!E.hy) return CARRIER[m];
  return E.hy > 1 ? 'what’s probably a mix of radio and cable' : 'a mix of radio and cable';
}
/** The way in words: "by cable to Seattle, then towers to New York". */
export function path({ legs }: LinkRoute): string {
  const parts: { carrier: string; to: string }[] = [];
  for (const leg of legs) {
    const carrier = carrierOf(leg);
    const last = parts.at(-1);
    if (last?.carrier === carrier) last.to = leg.to;
    else parts.push({ carrier, to: leg.to });
  }
  if (parts.length > 1) {
    const steps = parts.map((part) => `${part.carrier} to ${esc(cityName(part.to))}`);
    return `by ${steps.join(', then ')}`;
  }
  const [{ carrier }] = parts;
  if (carrier === 'towers') return 'by microwave towers';
  if (carrier === 'shortwave') return 'by shortwave radio';
  return `by ${carrier}`;
}
