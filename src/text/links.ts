// Turns links and routes into words: how a time is known, how it was calculated, how much fits through, and the way of a message.
import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import { AIR, GLASS } from '../model/geometry.ts';
import { city, DETOUR } from '../model/routes.ts';
import type { CrossCheck, Link, LinkFacts, LinkLeg, LinkRoute, Medium, Timed, TimeFact } from '../types.ts';
import { escapeHtml, exactKm, formatKm, formatTime, isApproximate, monthAndYear } from './format.ts';
import { endSentence, factsOf, linksByName, linksByNumber } from './sources.ts';

/** What carries a link. hy is part radio, part cable. */
export type LinkKind = Medium | 'hy';
/** The same in words, for people who can't see its color or its picture. */
export const KIND_WORDS: Record<LinkKind, string> = {
  mw: 'microwave',
  hf: 'shortwave',
  hy: 'radio and cable',
  fib: 'cable',
};

// ---------- how a time is known

export type Proof = 'Calculated' | 'Ordinary network' | 'Rough figure' | 'Upper limit' | 'Published';
/** The label of a time. */
export function proofLabel(time: Timed): Proof {
  if (time.est) return 'Calculated';
  if (time.ord) return 'Ordinary network';
  if (time.qt) return 'Rough figure';
  return time.lim ? 'Upper limit' : 'Published';
}

/** The calculation behind a time that nobody publishes. */
function calculation(link: Link): string {
  if (link.m === 'fib') return cableCalculation(link);
  const result = `÷ ${AIR.toFixed(1)} km per ms = ${formatTime(link.ms)}`;
  if (link.k) return `${exactKm(link.geo)} km from tower to tower × ${link.k} for the small bends in between ${result}`;
  const reason = link.m === 'mw' ? 'for the bends in the line of towers' : 'for the way up to the ionosphere and down';
  return `${exactKm(link.geo)} km straight × ${DETOUR[link.m]} ${reason} ${result}`;
}
function cableCalculation(link: Link): string {
  const speed = `${GLASS.toFixed(1)} km per ms`;
  const result = `÷ ${speed} = ${formatTime(link.ms)}`;
  const shareAtSea = link.sea ?? 0;
  const ends = link.land ? ` + ${exactKm(link.land)} km on land × ${DETOUR.land}` : '';
  if (link.cab) {
    const cable = `${exactKm(link.cab)} km of ${shareAtSea > 0.5 ? 'sea ' : ''}cable, its published length,`;
    return ends ? `(${cable}${ends}) ${result}` : `${cable} ${result}`;
  }
  if (link.cabms) {
    return `(${link.cabms} ms for the sea cable, as its owner publishes it, × ${speed}${ends}) ${result}`;
  }
  if (link.k) return `${exactKm(link.geo)} km along the drawn path × ${link.k} for the detour ${result}`;
  const atSea = link.geo * shareAtSea;
  const onLand = link.geo - atSea;
  const parts: string[] = [];
  if (atSea > 0.5) parts.push(`${exactKm(atSea)} km at sea × ${DETOUR.sea}`);
  if (onLand > 0.5) parts.push(`${exactKm(onLand)} km on land × ${DETOUR.land}`);
  return `${parts.length > 1 ? `(${parts.join(' + ')})` : parts[0]} ${result}`;
}

/** Is this the time of the link, apart from rounding? */
const fits = (ms: number, link: Link): boolean => Math.abs(ms - link.ms) <= Math.max(0.012, link.ms * 0.01);

/** The cross-check that really gives the number shown, when the main quote gives another one. */
function decidingCheck(link: Link): CrossCheck | undefined {
  const known = factsOf(link);
  const fact = known?.t;
  if (link.est || !fact?.ms || fact.n || fits(fact.ms, link)) return undefined;
  return known?.c?.find(([ms]) => fits(ms, link));
}

/** The words that the source prints, and our remark. */
function asPrinted(fact: TimeFact): string {
  if (!fact.p) return escapeHtml(fact.x);
  const quote = `“${escapeHtml(fact.p.replace(/[“”"]/g, ''))}”`;
  if (fact.x) return `${quote} (${escapeHtml(fact.x)})`;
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
  const label = proofLabel(link);
  if (label === 'Ordinary network') return 'Measured on an ordinary network';
  if (label !== 'Upper limit') return label;
  const year = /^\d{4}/.exec(date)?.[0];
  return `The operator ${year && year < '2025' ? 'gave' : 'gives'} only an upper limit`;
}

/** How the time of a link is known, with its source. */
export function timeEvidence(link: Link): string {
  if (link.est) return `Calculated, because no operator publishes an exact time: ${calculation(link)}.`;
  const fact = factsOf(link)?.t;
  const label = proofInWords(link, fact?.d);
  const from = fact?.s.length ? linksByNumber(fact.s) : linksByName(link.src);
  if (!fact) return `${label}. ${from}`;
  if (fact.n) return `${label}: ${endSentence(escapeHtml(fact.n))} ${from}`;
  const check = decidingCheck(link);
  if (check) {
    const [, words, source] = check;
    return `${label}: ${endSentence(escapeHtml(words))} That’s ${formatTime(link.ms)} one way. ${linksByNumber([source])}`;
  }
  const words = asPrinted(fact);
  const said = [words, escapeHtml(fact.e), monthAndYear(fact.d)].filter(Boolean).join(', ');
  const time = fact.ms < 0.995 ? formatTime(fact.ms) : `${Number(fact.ms.toFixed(3))} ms`;
  const half = fact.ms && isThereAndBack(fact) && fits(fact.ms, link) ? ` Half of that is ${time} one way.` : '';
  return `${label}${words ? `: ${said}` : ''}.${half} ${from}`;
}

/** Other known times for the same link. The words lead to the source. */
function otherTimes(link: Link, known: LinkFacts): string {
  const deciding = decidingCheck(link);
  const times = (known.c ?? [])
    .filter((check) => check !== deciding)
    .map(([ms, words, source]) => ({ ms, words: escapeHtml(words), source }));
  // The time of the main quote is one of the others when a cross-check gives the number shown.
  if (deciding && known.t) {
    const { ms, e, s } = known.t;
    times.push({ ms, words: asPrinted(known.t) + (e ? `, ${escapeHtml(e)}` : ''), source: s[0] });
  }
  if (!times.length) return '';
  const rows = times.map(({ ms, words, source }) => {
    return `<li><b>${formatTime(ms)}</b><span>${linkedWords(endSentence(words), source)}</span></li>`;
  });
  return `<ul class="oth" aria-label="Other known times, one way">${rows.join('')}</ul>`;
}
/** A quote becomes a link as a whole, all other words up to the first comma. */
function linkedWords(words: string, source: number): string {
  const found = facts()?.src[source];
  if (!found) return words;
  const [title, url] = found;
  const start = words.startsWith('“') ? words : (/^[^,]{3,60}(?=,)/.exec(words)?.[0] ?? words.replace(/\.$/, ''));
  return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener" title="${escapeHtml(title)}">${start}</a>${words.slice(start.length)}`;
}

// ---------- how much fits through

const BITS: Record<string, number> = { 'kbit/s': 1e3, 'Mbit/s': 1e6, 'Gbit/s': 1e9, 'Tbit/s': 1e12 };
/** Bits per second, or 0 if nobody publishes a figure. */
export function bitsPerSecond(link: Link): number {
  const bandwidth = factsOf(link)?.b;
  return bandwidth ? bandwidth.v * (BITS[bandwidth.u] ?? 0) : 0;
}
/** The bandwidth as printed, such as "10 Gbit/s". */
export function formatBandwidth(link: Link): string {
  const bandwidth = factsOf(link)?.b;
  return bandwidth?.v ? `${bandwidth.v.toLocaleString('en-GB')} ${bandwidth.u}` : '';
}

/** Words of a source and what we write in the list of links. The first line that fits counts. */
const COVERS: [words: RegExp, label: string][] = [
  [/another company/, 'another company’s line'],
  [/another cable/, 'another cable'],
  [/possible cable/, 'one possible cable'],
  [/whole network/, 'one network'],
  [/whole .*cable/, 'whole cable'],
  [/possible line/, 'one possible line'],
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
export function bandwidthScope(link: Link): string {
  const covered = factsOf(link)?.b?.o ?? '';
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
export const mixedInWords = (link?: { hy?: number }): string =>
  (link?.hy ?? 0) > 1 ? 'Probably part radio, part cable' : 'Part radio, part cable';

const row = (term: string, text: string): string => (text ? `<div><dt>${term}</dt><dd>${text}</dd></div>` : '');

function pathOf(known: LinkFacts): string {
  let length = '';
  if (known.l) length = ` ${escapeHtml(known.l)}`;
  else if (known.km) length = ` Length ${formatKm(known.km)} km.`;
  const since = known.y ? ` In service since ${escapeHtml(known.y)}.` : '';
  return `${endSentence(escapeHtml(known.r))}${length}${since} ${linksByNumber(known.s)}`;
}

function bandwidthOf(link: Link, known: LinkFacts): string {
  const bandwidth = known.b;
  if (!bandwidth) return '';
  const covered = bandwidth.o ? `, ${escapeHtml(coveredInWords(bandwidth.o))}` : '';
  const figure = bandwidth.v ? `<b>${formatBandwidth(link)}</b>${covered}. ` : '';
  return `${figure}${endSentence(escapeHtml(bandwidth.x))} ${linksByNumber(bandwidth.s)}`;
}

/** Four answers about one link: how its time is known, where it runs, how much fits through, and what others say. With `fold` the last one is closed at first. */
export function linkEvidence(link: Link, fold = false): string {
  const known = factsOf(link);
  if (!known) return `<dl class="prov">${row('Time', timeEvidence(link))}</dl>`;
  const others = otherTimes(link, known);
  const count = known.c?.length ?? 0;
  const rows = `${row('Time', timeEvidence(link))}${row('Path', pathOf(known))}${row('Bandwidth', bandwidthOf(link, known))}`;
  if (!fold || !others) return `<dl class="prov">${rows}${row('Other times', others)}</dl>`;
  const title = count > 1 ? `${count} other known times` : 'Another known time';
  return `<dl class="prov">${rows}</dl><details class="chk"><summary>${title}</summary>${others}</details>`;
}

// ---------- names and words for a route

/** Name of a city or of a place where cables meet. */
export const cityName = (id: string): string => city[id]?.n || DATA.nodes[id][2];

/** Why a message goes by cable alone. */
export const NO_FASTER_RADIO = 'We know of no working radio link with a shorter published time on this route.';

/** The operator runs a radio link of this route for only a part of the day. */
const isPartOfTheDay = (route: LinkRoute): boolean => route.legs.some(({ E }) => E.hrs);
/** This fact for the end of a sentence about the lead over cable, and as a sentence of its own. */
export const onlySometimes = (route: LinkRoute): string => (isPartOfTheDay(route) ? ', but only part of the day' : '');
export const sayOnlySometimes = (route: LinkRoute): string =>
  isPartOfTheDay(route) ? ' The shortwave link runs only part of the day.' : '';

/** How far radio is ahead of cable. "At least" only when the radio figure is an upper limit and the cable figure is exact. */
export function leadInWords(radio: Timed, cable: Timed, ms: number): string {
  if (isApproximate(radio) || isApproximate(cable) || cable.lim) {
    const atMost = cable.lim && !isApproximate(cable) && !radio.lim;
    return (atMost ? 'up to ' : 'about ') + (ms < 1 ? formatTime(ms) : `${ms.toFixed(1)} ms`);
  }
  if (!radio.lim) return formatTime(ms);
  const stepsPerMs = ms < 9.995 ? 100 : 10;
  return `at least ${formatTime(Math.floor(ms * stepsPerMs + 1e-6) / stepsPerMs)}`;
}

const NAME: Record<Medium, string> = { mw: 'microwave', hf: 'shortwave', fib: 'cable' };
/** What carries the message, in order: "microwave, then cable". A longer chain is shortened to its kinds: "microwave, shortwave and cable". */
export function mediaInWords({ legs }: LinkRoute): string {
  if (legs.some((leg) => leg.E.hy)) {
    const certain = legs.some((leg) => leg.m !== 'fib' || leg.E.hy === 1);
    return `${certain ? '' : 'probably '}part radio, part cable`;
  }
  const chain = legs.map((leg) => NAME[leg.m]).filter((name, i, all) => name !== all[i - 1]);
  if (chain.length < 3) return chain.join(', then ');
  const kinds = [...new Set(chain)];
  return `${kinds.slice(0, -1).join(', ')} and ${kinds[kinds.length - 1]}`;
}

const CARRIER: Record<Medium, string> = { mw: 'towers', hf: 'shortwave', fib: 'cable' };
function carrierOf({ m, E }: LinkLeg): string {
  if (!E.hy) return CARRIER[m];
  return E.hy > 1 ? 'what’s probably a mix of radio and cable' : 'a mix of radio and cable';
}
/** The way in words: "by cable to Seattle, then towers to New York". */
export function wayInWords({ legs }: LinkRoute): string {
  const parts: { carrier: string; to: string }[] = [];
  for (const leg of legs) {
    const carrier = carrierOf(leg);
    const last = parts.at(-1);
    if (last?.carrier === carrier) last.to = leg.to;
    else parts.push({ carrier, to: leg.to });
  }
  if (parts.length > 1) {
    const steps = parts.map((part) => `${part.carrier} to ${escapeHtml(cityName(part.to))}`);
    return `by ${steps.join(', then ')}`;
  }
  const [{ carrier }] = parts;
  if (carrier === 'towers') return 'by microwave towers';
  if (carrier === 'shortwave') return 'by shortwave radio';
  return `by ${carrier}`;
}
