// The shapes of the data that all parts of the page share.
// Times are one way in milliseconds, distances in kilometers, points are [longitude, latitude] in degrees.

export type Point = [lon: number, lat: number];
export type Vector = [x: number, y: number, z: number];

/** Microwave towers, shortwave radio, fiber-optic cable. */
export type Medium = 'mw' | 'hf' | 'fib';
/** Also the simulated satellites and the straight line at the speed of light. */
export type PathMedium = Medium | 'sat' | 'light';
export type WeatherId = 'clear' | 'rain' | 'storm' | 'both';
/** What the map shows: one route, news that spreads from one city, or all radio links. */
export type Mode = 'trade' | 'shock' | 'radio';

/** Opening and closing time in local time, such as 09:30. */
export type Hours = [open: string, close: string];

export interface City {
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
  /** What trades during the hours below. */
  mk?: string;
  open?: string;
  close?: string;
  /** Exchanges with the place of their data center. */
  dc: [exchange: string, place: string][];
  /** Trading firms with an office here. */
  firms: string[];
  /** More about the hours. */
  more?: string;
  /** Trading sessions, if there is more than one a day or the days differ: [days, opens, closes]. */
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

/** A link with its drawn path and its time, ready for the search of routes. */
export interface Link extends LinkData {
  ms: number;
  back: number;
  i: number;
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
}

export interface Leg {
  from: string;
  to: string;
  m: PathMedium;
  E: Link;
  ms: number;
  len: number;
  /** The message runs from b to a. */
  rev?: boolean;
  /** Time at the start and at the end of the leg. */
  t0: number;
  t1: number;
  hops?: number;
}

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

export interface Route {
  legs: Leg[];
  ms: number;
  len: number;
  P: PathPoint[];
  /** At least one leg is radio. */
  air?: boolean;
  /** Part of the time is calculated, rounded, measured on an ordinary network, or our own sum. */
  est?: boolean;
  qt?: boolean;
  ord?: boolean;
  sum?: boolean;
  /** Only an upper limit. */
  lim?: boolean;
}

/** Simulated satellite times: middle value, lowest, highest, and middle value on a fixed grid of lasers. */
export type SatelliteTimes = [best: number, low: number, high: number, grid: number];

/** One row of the list of radio links. */
export interface RadioRow {
  /** Names of the records in research/. */
  f: string;
  k: string;
  name?: string;
  a?: string;
  b?: string;
  t?: string;
  y?: string;
  op: string;
  st?: 'old' | 'planned' | 'gone' | 'seen' | 'never';
  lab?: string;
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
  c?: [ms: number, words: string, sources: number[]][];
  b?: BandwidthFact;
  low?: number;
}

/** facts.js: all sources, and which of them stand behind each link, note, radio row and city. */
export interface Facts {
  src: Source[];
  links: Record<string, LinkFacts>;
  fact: Record<string, [text: string, sources: number[]]>;
  air: Record<string, number[]>;
  city: Record<string, [what: string, sources: number[]][]>;
}

declare global {
  interface Window {
    /** Set by facts.js, which loads after the map. */
    FACTS?: Facts;
    /** The offline file carries its pictures here. */
    ATLAS?: Record<string, string>;
  }
}
