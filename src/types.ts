// The shapes of the data that all parts of the page share.
// Times are one way in milliseconds, distances in kilometers, points are [longitude, latitude] in degrees.

export type Point = [lon: number, lat: number];
export type Vector = [x: number, y: number, z: number];

/** Microwave towers, shortwave radio, fiber-optic cable. */
export type Medium = 'mw' | 'hf' | 'fib';
/** Which links the visitor wants to see. Towers count together with links that are part radio, part cable. */
export type MediumChoice = 'all' | Medium;
/** Also the simulated satellites and the straight line at the speed of light. */
export type PathMedium = Medium | 'sat' | 'light';
export type WeatherId = 'clear' | 'rain' | 'storm' | 'both';
/** What the map shows: one route, news that spreads from one city, or all links. The last one is called radio, as in its address. */
export type Mode = 'trade' | 'shock' | 'radio';

/** Opening and closing time in local time, such as 09:30. */
export type Hours = [open: string, close: string];

/** Where a city lies. The short names keep the data small. */
export interface Place {
  /** Three letters, such as nyc. */
  id: string;
  /** Name. */
  n: string;
  lat: number;
  lon: number;
  /** 1 is a main financial center and always has its name on the map. */
  tier: number;
  /** Region of the city list. */
  r: string;
  /** Time zone, such as Europe/London. */
  tz: string;
  /** Where the computers are, if that is not in the city. */
  site?: string;
}

/** What trades in a city, where and when. */
export interface Market {
  /** Exchanges with the place of their data center. */
  dc: [exchange: string, place: string][];
  /** Trading firms with an office here. */
  firms: string[];
  /** What trades during the hours below. */
  mk?: string;
  open?: string;
  close?: string;
  /** More about the hours. */
  more?: string;
  /** Trading sessions, if one opening and one closing time cannot describe them. */
  ses?: [days: string, open: string, close: string][];
  /** The sessions in words. */
  says?: string;
  /** Other hours while New York has daylight saving time. */
  dst?: Hours;
  /** Trading days, if they are not Monday to Friday. */
  days?: string;
  lunch?: Hours;
  /** A change that is already decided: [date, new closing time]. */
  next?: [date: string, close: string];
}

export interface City extends Place, Market {}

/** A place where cables meet, without a market of its own. */
export type Hub = [lon: number, lat: number, name: string];

/** Time there and back in ms, its source, and a remark if an end is far from its city. */
export type OrdinaryTime = [ms: number, source: string, farEnd?: string];

/** A remark about a pair of cities with the names of its sources. */
export type Note = [text: string, sources: string | string[]];

export type ShortSource = [title: string, url: string];

/** One link as it stands in links.json. */
export interface LinkData {
  id: string;
  m: Medium;
  /** Ends: a city or a landing point. */
  a: string;
  b: string;
  /** One-way time. Missing if it is calculated from the length. */
  ms?: number;
  /** One-way time from b to a, if it differs. */
  back?: number;
  /** The operator gives only an upper limit. */
  lim?: number;
  /** A rounded or second-hand figure. */
  qt?: number;
  /** Measured on an ordinary network. */
  ord?: number;
  /** 1: part radio, part cable. 2: probably so. */
  hy?: number;
  /** The operator says only that this link is wireless. The kind of radio is our guess. */
  unsure?: number;
  /** Works only from a to b. */
  one?: number;
  /** About how many hours a day a shortwave link works. */
  hrs?: number;
  /** The text on the card of the link. */
  op?: string;
  /** Points of its own path. */
  via?: Point[];
  /** Places whose links lend it their path, with free points in between. */
  stops?: (string | Point)[];
  /** Longer than the drawn path by this factor. */
  k?: number;
  /** Share of the path at sea, 0 to 1. */
  sea?: number;
  /** Published length of the sea cable in km, and of the land routes at its ends. */
  cab?: number;
  land?: number;
  /** Published one-way time of the sea cable alone. */
  cabms?: number;
  /** Number of tower hops, if it is known. */
  hopN?: number;
}

/** A line on the Earth: its points, the distance in km up to each point, and its whole length. */
export interface Line {
  pts: Point[];
  cum: number[];
  km: number;
}

/** A link with its drawn path and its time, ready for the search of routes. */
export interface Link extends LinkData {
  ms: number;
  back: number;
  /** Place in the list of all links. */
  i: number;
  /** The name under which facts.json keeps its sources. */
  key: string;
  /** Drawn path, and the distance in km up to each point. */
  pts: Point[];
  cum: number[];
  /** Length of the drawn path and length used for the time. */
  geo: number;
  len: number;
  /** The time is calculated. */
  est: boolean;
  /** No route uses this link. */
  off: boolean;
  /** Source of a time on an ordinary network. */
  src?: string;
  /** Points of the path where the cable leaves or reaches the coast. Known once the map has drawn a route over it. */
  shore?: number[];
}

/** What a leg runs on: a link, or a path that nobody has built, such as a straight ray of light. */
export type LegPath = Partial<Omit<Link, 'm'>> & { m: PathMedium; geo: number; pts: Point[]; cum: number[] };

export interface Leg {
  from: string;
  to: string;
  m: PathMedium;
  E: LegPath;
  ms: number;
  len: number;
  /** The message runs from b to a. */
  rev: boolean;
  /** Time at the start and at the end of the leg. */
  t0: number;
  t1: number;
  /** Tower hops, bounces of shortwave or satellites. */
  hops: number;
}

/** A leg that runs on a real link. */
export interface LinkLeg extends Leg {
  m: Medium;
  E: Link;
}

/** A leg before its times and hops are worked out. */
export type NewLeg<L extends Leg = Leg> = Omit<L, 't0' | 't1' | 'hops'>;

/** A point of a route with the time at which the message passes it. */
export interface PathPoint {
  lon: number;
  lat: number;
  t: number;
  /** Number of the leg and share of the leg, 0 to 1. */
  li: number;
  f: number;
  /** Height above the ground in Earth radii. */
  alt: number;
}

export interface Route<L extends Leg = Leg> {
  legs: L[];
  ms: number;
  len: number;
  /** The way as points, for drawing. */
  readonly P: PathPoint[];
  /** At least one leg is radio. */
  air?: boolean;
  /** Part of the time is calculated, rounded or measured on an ordinary network. */
  est?: boolean;
  /** Our own sum over several links, which nobody sells or guarantees. */
  sum?: boolean;
  /** Only an upper limit. */
  lim?: boolean;
}

/** A route over real links. */
export type LinkRoute = Route<LinkLeg>;

/** A path through satellites at one moment. */
export interface SatelliteRoute extends Route {
  /** Numbers of the satellites, in order. */
  ids: number[];
  /** Number of satellites. */
  sats: number;
  /** The two cities and the satellites: longitude, latitude, height in Earth radii, and x, y, z in km for satellites. */
  N: number[][];
}

/** Everything that has a time with a label: a link or a route. */
export interface Timed {
  ms: number;
  est?: boolean;
  qt?: number;
  ord?: number;
  sum?: boolean;
  lim?: boolean | number;
}

/** Simulated satellite times of a pair: median, lowest, highest, and median on a fixed grid of lasers. */
export interface SatelliteStats {
  ms: number;
  lo: number;
  hi: number;
  grid: number;
  len: number;
}

/** One row of the list of radio links that no route uses. */
export interface RadioRow {
  /** Numbers of the checked rows in research/topic-radio-list-1 and -2, where the sources come from. */
  f: string;
  /** hy is part radio, part cable. none is a route where we looked for radio in vain. */
  k: 'mw' | 'hf' | 'hy' | 'metro' | 'none';
  name?: string;
  a?: string;
  b?: string;
  /** Time as text. */
  t?: string;
  /** Where the time comes from, or that there is none. */
  y?: string;
  /** What we know about it. */
  op: string;
  /** Missing if the link works. old is a time from years ago, seen are tests and claims. */
  st?: 'old' | 'planned' | 'gone' | 'seen' | 'never';
  /** What to write instead of "No longer listed." */
  lab?: string;
  /** What to say on the card of a route where this link once worked. */
  say?: string;
}

/** [title, address, date, short name] */
export type Source = [title: string, url: string, date: string, short?: string];

/** A time that a source gives for a link. */
export interface TimeFact {
  /** published, limit, quoted, measured or calculated */
  k: string;
  ms: number;
  /** As printed in the source. */
  p: string;
  /** Between which places. */
  e: string;
  d: string;
  s: number[];
  x?: string;
  n?: string;
}

export interface BandwidthFact {
  v: number;
  u: string;
  /** What the figure covers. */
  o: string;
  x: string;
  s: number[];
}

/** Another time for the same link: its source is a number in the list of sources. */
export type CrossCheck = [ms: number, words: string, source: number];

/** What the sources say about one link. */
export interface LinkFacts {
  /** Name and path. */
  n: string;
  r: string;
  km?: number;
  l?: string;
  y?: string;
  s: number[];
  t?: TimeFact;
  /** Other times: [ms, words, numbers of sources]. */
  c?: CrossCheck[];
  b?: BandwidthFact;
}

/** facts.json: all sources, and which of them stand behind each link, note, radio row and city. */
export interface Facts {
  src: Source[];
  links: Record<string, LinkFacts>;
  fact: Record<string, [text: string, sources: number[]]>;
  air: Record<string, number[]>;
  city: Record<string, [what: string, sources: number[]][]>;
}

/** Lines as whole-number steps: the first two numbers are a point, all others are steps from point to point. */
export type Steps = number[];

/** geo.js: lines from Natural Earth. */
export interface Lines {
  /** Borders, disputed borders, states and provinces, rivers, coasts. */
  b: Steps[];
  d: Steps[];
  s: Steps[];
  r: Steps[];
  c: Steps[];
}

declare global {
  interface Window {
    /** facts.js and geo.js set these two. They load after the page. */
    FACTS?: Facts;
    GEO?: Lines;
    /** The names of the files on the public site by those that they have everywhere else. */
    NAMES?: Record<string, string>;
    /** The answers to the first pictures, by name. The build writes the script that asks for them into the page. */
    EARLY?: Record<string, Promise<Response>>;
    /** The offline file carries its pictures here. */
    ATLAS?: Record<string, string>;
    /** The offline file carries the programs of both pages here. */
    PAGES?: Record<'map' | 'deck', () => void>;
  }
}
