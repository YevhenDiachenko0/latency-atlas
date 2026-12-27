// Reads the folder research/: what the sources say about every link, note and city, and what we decided by hand.
import fs from 'node:fs';
import path from 'node:path';

/** A source as the research noted it. Dates are 2026, 2026-12 or 2026-12-27. */
export interface Cited {
  title: string;
  url: string;
  date?: string;
}

/** published: the operator says so. limit: "under". quoted: rounded or second-hand. measured: on an ordinary network. */
export type TimeKind = 'published' | 'limit' | 'quoted' | 'measured';

export interface ResearchedTime {
  kind: TimeKind | 'none';
  one_way_ms: number | null;
  /** The words of the source. */
  printed?: string;
  /** Between which places. */
  ends?: string;
  date?: string;
  src: Cited[];
  /** How we got the time, if the source does not simply print it. */
  note?: string;
}
export interface KnownTime extends ResearchedTime {
  kind: TimeKind;
  one_way_ms: number;
}

/** Another time for the same link. */
export interface OtherTime {
  one_way_ms: number;
  what: string;
  src?: Cited;
}

export interface Capacity {
  value?: number | null;
  unit?: string;
  /** What the figure covers. */
  of?: string;
  text: string;
  src: Cited[];
}

/** What the sources say about one link. */
export interface LinkRecord {
  id: string;
  /** unsourced: no source confirms the path. */
  route: { verdict: 'confirmed' | 'corrected' | 'unsourced'; km: number | null; src: Cited[] };
  time: ResearchedTime;
  check: OtherTime[];
  cap: Capacity;
  confidence: string;
}

/** A choice made by hand. The first entry of decisions.json explains every field. */
export interface Decision {
  take?: number;
  calc?: string;
  set?: ResearchedTime;
  kind?: TimeKind;
  check?: OtherTime[];
  nocheck?: number[];
  noold?: number;
  cap?: Capacity | string;
  capof?: string;
  date?: string;
}

type DecisionFile = Record<string, Decision> & {
  _drop: { host: string }[];
  _len: Record<string, string>;
  _print: Record<string, [words: string, remark?: string]>;
};

/** The edited words of one link. */
export interface LinkWords {
  name: string;
  /** Stands first on the card of the link. */
  text: string;
  path: string;
  since: string;
  ends: string;
  bandwidth: string;
  /** Words for each cross-check, found by its time. Empty words leave it out of the card. */
  checks: [ms: number, words: string][];
  note?: [ms: number | null, words: string];
}

export interface Fact {
  id: string;
  caveat?: string;
  src: Cited[];
}

/** Words and sources of a numbered note that were edited later. */
export interface ExtraFact {
  n?: string;
  /** Replaces the sources of the fact. */
  src?: Cited[];
  /** More sources, and parts of the addresses of sources that are left out. */
  more?: Cited[];
  drop?: string[];
  /** Part of an address, and what the source is called instead. */
  retitle?: Record<string, [title: string, date?: string, url?: string]>;
}

export interface CityRecord {
  id: string;
  fields: { field: string; shown: string; src: Cited[] }[];
}

export interface Research {
  /** By the id of the link in src/data/links.json, such as chi-nyc-mw. */
  links: Map<string, LinkRecord>;
  decisions: Map<string, Decision>;
  words: Map<string, LinkWords>;
  /** Hosts whose pages we do not use as sources. */
  dropped: string[];
  /** Whose length the researched length is. Empty words print no length. */
  lengths: Map<string, string>;
  /** What the source really prints, and our remark about it. */
  printed: Map<string, [words: string, remark?: string]>;
  /** The numbered notes. */
  facts: Map<string, Fact>;
  extraFacts: Map<string, ExtraFact>;
  /** Rows of the two lists of radio links: A0 to A59, and N1-3 for the third new row of the first list. */
  radio: Map<string, Fact>;
  cities: CityRecord[];
  /** More sources for a city: name on its card, and pages with title and address. */
  extraCity: Map<string, [what: string, pages: [title: string, url: string][]][]>;
  /** One page has one name, also when several links cite it. By address, or ripe:123 for a public test of RIPE Atlas. */
  names: Map<string, string>;
  /** Short names of sources for the cards, by address. */
  short: Map<string, string>;
}

const MEDIA: Record<string, string> = { microwave: 'mw', shortwave: 'hf', 'radio and cable mix': 'hy', fibre: 'fib' };

/** The links on the page have names such as chi-nyc-mw. A second link of the same kind gets a 2 at the end. */
function linkNames(list: { id: string; a: string; b: string; medium: string }[]): Map<string, string> {
  const count = new Map<string, number>();
  const names = new Map<string, string>();
  for (const { id, a, b, medium } of list) {
    const name = `${a}-${b}-${MEDIA[medium]}`;
    const n = (count.get(name) ?? 0) + 1;
    count.set(name, n);
    names.set(id, n > 1 ? name + n : name);
  }
  return names;
}

/** An object as a map. Entries that start with _ are remarks or lists of their own. */
const entries = <T>(object: Record<string, T>): Map<string, T> =>
  new Map(Object.entries(object).filter(([key]) => !key.startsWith('_')));

export function readResearch(folder: string): Research {
  /** The files are written by hand and checked by their use, so their shape is taken on trust here. */
  const read = <T>(file: string): T => {
    try {
      return JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
    } catch (error) {
      throw new Error(`research/${file} cannot be read`, { cause: error });
    }
  };
  // City files, radio lists, other topics, and one file for each group of links.
  const files = fs
    .readdirSync(folder)
    .filter((file) => file.endsWith('.final.json'))
    .sort();
  const cityFiles = files.filter((file) => file.startsWith('topic-cities-'));
  const radioFiles = files.filter((file) => file.startsWith('topic-radio-list-'));
  const factFiles = files.filter(
    (file) => file.startsWith('topic-') && !cityFiles.includes(file) && !radioFiles.includes(file),
  );
  const linkFiles = files.filter((file) => !file.startsWith('topic-'));

  const names = linkNames(read('links.json'));
  const links = new Map<string, LinkRecord>();
  for (const file of linkFiles) {
    for (const record of read<LinkRecord[]>(file)) {
      const name = names.get(record.id);
      if (!name) throw new Error(`research/${file}: ${record.id} is not in research/links.json`);
      links.set(name, record);
    }
  }

  const radio = new Map<string, Fact>();
  radioFiles.forEach((file, i) => {
    for (const row of read<Fact[]>(file)) radio.set(row.id.replace(/^NEW/, `N${i + 1}-`), row);
  });

  const { _drop, _len, _print, ...decisions } = read<DecisionFile>('decisions.json');

  return {
    links,
    decisions: entries<Decision>(decisions),
    words: entries(read<Record<string, LinkWords>>('texts.json')),
    dropped: _drop.map(({ host }) => host),
    lengths: entries(_len),
    printed: entries(_print),
    facts: new Map(factFiles.flatMap((file) => read<Fact[]>(file).map((fact) => [fact.id, fact]))),
    extraFacts: entries(read<Record<string, ExtraFact>>('extra-facts.json')),
    radio,
    cities: cityFiles.flatMap((file) => read<CityRecord[]>(file)),
    extraCity: entries(read<Record<string, [string, [string, string][]][]>>('extra-city.json')),
    names: entries(read<Record<string, string>>('names.json')),
    short: entries(read<Record<string, string>>('short.json')),
  };
}

function known(time: ResearchedTime): KnownTime | null {
  const { kind, one_way_ms } = time;
  return kind !== 'none' && one_way_ms ? { ...time, kind, one_way_ms } : null;
}

/** Decisions name a cross-check by its time, rounded to about 0.01 ms. */
const sameTime = (p: number, q: number): boolean => Math.abs(p - q) < 0.006;

export interface Decided {
  /** The time that the page shows, or null if it calculates the time. */
  time: KnownTime | null;
  /** All other times that we know. */
  others: OtherTime[];
  /** The bandwidth, or null if we know nothing about it. */
  capacity: Capacity | null;
}

/** What counts for a link after our decisions. */
export function decide(research: Research, record: LinkRecord, decision: Decision = {}): Decided {
  const { take, set, calc, kind, check = [], nocheck = [], noold } = decision;
  const capacity = capacityOf(research, record, decision);
  const wanted = record.check.filter((other) => !nocheck.some((ms) => sameTime(ms, other.one_way_ms)));
  const others = [...wanted, ...check];
  if (take === undefined && !set && !calc) {
    return { time: known({ ...record.time, kind: kind ?? record.time.kind }), others, capacity };
  }

  let time: KnownTime | null = null;
  if (take !== undefined) {
    const place = others.findIndex((other) => sameTime(take, other.one_way_ms));
    if (place < 0 || !kind) throw new Error(`decisions.json, ${record.id}: no kind, or no cross-check of ${take} ms`);
    const [{ one_way_ms, what, src }] = others.splice(place, 1);
    time = { kind, one_way_ms, note: what, date: src?.date, src: src ? [src] : [] };
  } else if (set) time = known(set);

  // The researched time steps back and becomes a cross-check.
  const old = known(record.time);
  if (old && !noold) others.unshift({ one_way_ms: old.one_way_ms, what: `Printed: ${old.printed}`, src: old.src[0] });
  return { time, others, capacity };
}

function capacityOf({ links }: Research, record: LinkRecord, { cap }: Decision): Capacity | null {
  // A name means that the figure of another link counts, for example of the cable on which this link runs.
  const capacity = typeof cap === 'string' ? links.get(cap)?.cap : (cap ?? record.cap);
  if (!capacity) throw new Error(`decisions.json, ${record.id}: cap names ${cap}, which is not in research/`);
  return capacity.value || capacity.text.trim() ? capacity : null;
}
