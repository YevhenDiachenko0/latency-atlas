// Packs the sources of all links, notes, radio links and cities into facts.json, which the page loads after the map.
import { markets } from '../../src/data/markets.ts';
import { radioRows } from '../../src/data/radio.ts';
import type { BandwidthFact, CrossCheck, Facts, LinkData, LinkFacts, TimeFact } from '../../src/types.ts';
import { pageNotes } from './page-notes.ts';
import {
  type Capacity,
  type Cited,
  type CityRecord,
  type Decision,
  decide,
  type ExtraFact,
  type KnownTime,
  type LinkRecord,
  type LinkWords,
  type OtherTime,
  type Research,
} from './research.ts';
import { type SourceList, sourceList } from './source-list.ts';
import { american, tidy } from './words.ts';

/** Most sources behind one note or one row of the radio list. */
const MOST = 5;

export interface PackedFacts {
  facts: Facts;
  /** What is missing in research/. */
  problems: string[];
  /** Notes that are only a remark of our own. */
  withoutSource: string[];
}

/** What all parts of the packing share. */
interface Work {
  research: Research;
  sources: SourceList;
  problems: string[];
  /** The links on the map. */
  drawn: Set<string>;
}

export function packFacts(links: LinkData[], research: Research): PackedFacts {
  const work: Work = {
    research,
    sources: sourceList(research),
    problems: [],
    drawn: new Set(links.map(({ id }) => id)),
  };
  // A source gets its number when it is first needed, so the order of these four decides the numbers.
  const facts: Facts = {
    src: work.sources.list,
    links: packLinks(work),
    fact: packNotes(work),
    air: packRadio(work),
    city: packCities(work),
  };
  const withoutSource = Object.keys(facts.fact).filter((name) => !facts.fact[name][1].length);
  return { facts, problems: work.problems, withoutSource };
}

// ---------- links

function packLinks(work: Work): Facts['links'] {
  const { research, drawn, problems } = work;
  for (const id of drawn) if (!research.links.has(id)) problems.push(`${id}: research/ says nothing about this link`);
  const packed: Facts['links'] = {};
  for (const [id, record] of research.links) {
    // Links that we no longer draw keep their research, but the page does not need it.
    if (!drawn.has(id)) continue;
    const words = research.words.get(id);
    if (!words) {
      problems.push(`${id}: texts.json has no words for this link`);
      continue;
    }
    const link = packLink(work, id, record, words);
    if (!link.s.length && !link.t?.s.length) problems.push(`${id}: no source for the path or the time`);
    packed[id] = link;
  }
  return packed;
}

function packLink(work: Work, id: string, record: LinkRecord, words: LinkWords): LinkFacts {
  const { research, sources } = work;
  const decision = research.decisions.get(id) ?? {};
  const { time, others, capacity } = decide(research, record, decision);
  const lengthOf = research.lengths.get(id);
  const km = record.route.km && lengthOf !== '' ? Math.round(record.route.km) : undefined;

  // The order of these four calls decides the numbers of the sources.
  const s = sources.numbers(record.route.src);
  const t = time ? packTime(work, id, time, words, decision) : undefined;
  const b = capacity ? packBandwidth(work, capacity, words, decision) : undefined;
  const c = packOtherTimes(work, id, others, words);
  return {
    n: american(words.name),
    r: american(words.path),
    km,
    l: km && lengthOf ? american(lengthOf) : undefined,
    y: american(words.since) || undefined,
    s,
    t,
    c: c.length ? c : undefined,
    b,
    low: record.confidence === 'low' ? 1 : undefined,
  };
}

function packTime(work: Work, id: string, time: KnownTime, words: LinkWords, decision: Decision): TimeFact {
  const [printed, remark] = work.research.printed.get(id) ?? [tidy(time.printed)];
  let note: string | undefined;
  if (time.note) {
    note = words.note?.[1];
    if (!note) work.problems.push(`${id}: texts.json has no note about the time: ${time.note}`);
  }
  return {
    k: time.kind,
    ms: time.one_way_ms,
    // A quote keeps the spelling of its source.
    p: printed,
    // With a note, the note says between which places.
    e: american(time.note ? tidy(time.ends) : words.ends),
    d: american(decision.date ?? tidy(time.date)),
    s: work.sources.numbers(time.src),
    n: note && american(note),
    x: remark && american(remark),
  };
}

function packBandwidth(work: Work, capacity: Capacity, words: LinkWords, decision: Decision): BandwidthFact {
  let text: string | undefined = words.bandwidth;
  if (typeof decision.cap === 'string') text = work.research.words.get(decision.cap)?.bandwidth;
  else if (decision.cap) text = decision.cap.text;
  return {
    v: capacity.value ?? 0,
    u: tidy(capacity.unit),
    o: american(decision.capof ?? tidy(capacity.of)),
    x: american(text ?? ''),
    s: work.sources.numbers(capacity.src),
  };
}

/** Cross-checks have edited words, found by their time. If these are empty, the card leaves the cross-check out. */
function packOtherTimes(work: Work, id: string, others: OtherTime[], words: LinkWords): CrossCheck[] {
  const left = [...words.checks];
  return others.flatMap((other): CrossCheck[] => {
    if (!other.src || !work.sources.usable([other.src]).length) return [];
    const ms = +other.one_way_ms.toFixed(3);
    const place = left.findIndex(([time]) => Math.abs(time - ms) < 0.002);
    if (place < 0) {
      work.problems.push(`${id}: texts.json has no words for the cross-check of ${ms} ms: ${other.what}`);
      return [];
    }
    const [[, text]] = left.splice(place, 1);
    if (!text) return [];
    const [source] = work.sources.numbers([other.src]);
    return [[ms, american(text), source]];
  });
}

// ---------- numbered notes

function packNotes({ research, sources, problems, drawn }: Work): Facts['fact'] {
  const packed: Facts['fact'] = {};
  for (const name of pageNotes(research)) {
    if (name.startsWith('link:')) {
      if (!drawn.has(name.slice(5))) problems.push(`The page has a note about ${name}, but there is no such link`);
      continue;
    }
    const fact = research.facts.get(name);
    const extra = research.extraFacts.get(name);
    if (!fact && !extra) {
      problems.push(`The page has the note ${name}, but research/ has no such fact`);
      continue;
    }
    const cited = (extra?.src ?? fact?.src ?? [])
      .filter(({ url }) => !extra?.drop?.some((part) => url.includes(part)))
      .map((source) => retitled(source, extra?.retitle));
    packed[name] = [
      american(tidy(extra?.n ?? fact?.caveat)),
      sources.numbers([...cited, ...(extra?.more ?? [])], MOST),
    ];
  }
  return packed;
}

function retitled(source: Cited, titles: ExtraFact['retitle'] = {}): Cited {
  const found = Object.entries(titles).find(([part]) => source.url.includes(part));
  if (!found) return source;
  const [title, date, url = source.url] = found[1];
  return { title, date, url };
}

// ---------- radio list

/** The sources of each row of the radio list. A row names the checked rows of research/ on which it stands, such as A6 N2-2. */
function packRadio({ research, sources, problems }: Work): Facts['air'] {
  const packed: Facts['air'] = {};
  for (const { f } of radioRows) {
    const cited = f.split(' ').flatMap((name) => {
      const row = research.radio.get(name);
      if (!row) problems.push(`src/data/radio.ts names the row ${name}, but research/ has no such row`);
      return row?.src ?? [];
    });
    packed[f] = sources.numbers(cited, MOST);
  }
  return packed;
}

// ---------- cities

/** The sources on the card of each city, by subject: its exchanges, the firms and the hours. */
function packCities({ research, sources }: Work): Facts['city'] {
  const packed: Facts['city'] = {};
  for (const city of research.cities) {
    const subjects = new Map<string, Cited[]>();
    const add = (subject: string, cited: Cited[]) => {
      if (cited.length) subjects.set(subject, [...(subjects.get(subject) ?? []), ...cited]);
    };
    for (const field of city.fields) {
      const [subject, most] = subjectOf(city.id, field);
      if (subject) add(subject, sources.usable(field.src, most));
    }
    for (const [subject, pages] of research.extraCity.get(city.id) ?? []) {
      add(subject, sources.usable(pages.map(([title, url]) => ({ title, url }))));
    }
    packed[city.id] = [...subjects].map(([subject, cited]) => [subject, sources.numbers(cited)]);
  }
  return packed;
}

/** The subject of a researched field, and how many of its sources the card shows. */
function subjectOf(
  city: string,
  { field, shown }: CityRecord['fields'][number],
): [subject: string | null, most: number] {
  if (field.startsWith('dc')) return [exchangeOnCard(city, field, tidy(shown).split(':')[0]), 2];
  if (field.startsWith('firms')) return ['Firms', 1];
  // The field about trading at night in Madrid tells of the move of the exchange to another building.
  if (field.includes('night')) return [city === 'mad' ? 'Move' : 'Other hours', 2];
  if (/mk|open|hours|lunch|days|dst/.test(field)) return ['Hours', 2];
  return [null, 0];
}

/**
 * The present name of an exchange on the card of its city. The card may have changed since the research, so the first word decides:
 * first of the entry at the same place, such as dc[0], then of all entries.
 */
function exchangeOnCard(city: string, field: string, researched: string): string {
  const firstWord = (name: string) => name.split(/[ ,]/)[0];
  const names = (markets[city]?.dc ?? []).map(([exchange]) => exchange.split(/[:,]/)[0]);
  const samePlace = names[Number(/\d+/.exec(field)?.[0])];
  if (samePlace && firstWord(samePlace) === firstWord(researched)) return samePlace;
  const same = names.find((name) => firstWord(name) === firstWord(researched));
  if (same) return same;
  return researched === 'empty' || researched === '(none)' ? 'Exchange' : researched;
}
