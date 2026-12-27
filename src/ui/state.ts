// What the visitor has chosen (S), and what the page works out from it while it runs (live).
import type { Aim } from '../map/projection.ts';
import { sunAt } from '../model/sun.ts';
import type { LinkRoute, Medium, Mode, Route, SatelliteRoute, SatelliteStats, WeatherId } from '../types.ts';
import { calm } from './dom.ts';

/** 0 is the flat map, 1 is the globe. */
export type View = 0 | 1;
export type Region = 'world' | 'us' | 'eu' | 'asia';

export interface State {
  /** The two cities. In the mode shock only a counts. */
  a: string;
  b: string;
  /** Weather. */
  sc: WeatherId;
  mode: Mode;
  /** The clock runs, and how fast: 1 is the usual speed. */
  play: boolean;
  pace: number;
  /** Time on the clock in ms. With reduced motion it starts at the end. */
  t: number;
  /** City under the mouse. */
  hover: string | null;
  /** First city of a new pair, while the visitor chooses the second one. */
  pick: string | null;
  /** Lane of the race under the mouse. The map dims all others. */
  look: string | null;
  /** The open menu. */
  menu: 'from' | 'to' | 'famous' | null;
  /** Mouse on the map in pixels. */
  ptr: [x: number, y: number] | null;
  /** Place where the sun stands overhead. */
  sun: { lon: number; lat: number };
  /** Satellites and radio links are shown. */
  sats: boolean;
  air: boolean;
  /** The view now, the last choice in each mode, and a choice for this pair only. */
  view: View;
  views: Partial<Record<Mode, View>>;
  over: View | null;
  /** Part of the world in the mode radio. */
  region: Region;
  /** Moment when the message arrived, and how many ms the clock still runs slowly after it. */
  arr: number;
  freeze: number;
  /** The race shows the side view, and the card shows all details. */
  deep: boolean;
  det: boolean;
  /** The visitor has turned the globe by hand, so it no longer turns by itself. */
  own: boolean;
  /** The globe shows the far side, where the news arrives last. */
  far: boolean;
  /** Time for the dots on the radio links, which never stop. */
  rt: number;
  /** Moment of the last change of weather. */
  wxT: number;
}
export const S: State = {
  a: 'nyc',
  b: 'lon',
  sc: 'clear',
  mode: 'trade',
  play: !calm,
  pace: 1,
  t: calm ? 1e9 : 0,
  hover: null,
  pick: null,
  look: null,
  menu: null,
  ptr: null,
  sun: sunAt(Date.now()),
  sats: true,
  air: true,
  view: 1,
  views: {},
  over: null,
  region: 'world',
  arr: 0,
  freeze: 0,
  deep: false,
  det: false,
  own: false,
  far: false,
  rt: 0,
  wxT: Number.NEGATIVE_INFINITY,
};

/** The change from one chain of satellites to the next, between two messages. */
export interface Handover {
  /** Moment of the simulation at the start, in seconds, and seconds until another chain is quicker. */
  t0: number;
  s: number;
  /** Satellites of the old chain, and the old chain where it is after the change. */
  ids: number[];
  old: SatelliteRoute | null;
  /** Seconds that have passed. */
  sec: number;
  done: boolean;
  /** How much of the new chain is drawn, and how far the old one has faded. 0 to 1. */
  grow: number;
  fade: number;
}

/** One city that the news reaches. */
export interface Hit {
  id: string;
  r: LinkRoute;
  /** The medium that carries the news for most of the time. */
  kind: Medium;
}

/** Mode trade: every way from a to b. */
export interface TradeResult {
  mode: 'trade';
  /** Longest time that the clock shows. */
  T: number;
  light: Route;
  /** Fastest route in this weather. The same object as `glass` if no radio helps. */
  best: LinkRoute;
  /** Fastest route in clear weather, and by cable alone. */
  clear: LinkRoute;
  glass: LinkRoute;
  /** Simulated times, and the chain of satellites at this moment. */
  sat: SatelliteStats | null;
  live: SatelliteRoute | null;
  /** The first chain that was drawn. Labels keep away from it. */
  first: SatelliteRoute | null;
  hand: Handover | null;
  /** A radio link that physics would allow where none is known. */
  wish: Route | null;
  /** The route in clear weather, if this weather has cut it. */
  dead: LinkRoute | null;
}
/** Mode shock: news spreads from a to all other cities, the nearest in time first. */
export interface ShockResult {
  mode: 'shock';
  T: number;
  hits: Hit[];
}
/** Mode radio: every radio link, with a shift `o` so that their dots don't start together. */
export interface RadioResult {
  mode: 'radio';
  T: number;
  air: (LinkRoute & { o: number })[];
}
export type Result = TradeResult | ShockResult | RadioResult | { mode: null; T: 0 };

/** A flight of the camera. */
export interface Flight {
  from: Aim & { m: number };
  to: Aim & { m: number };
  /** Share of the way, 0 to 1. */
  t: number;
  ms: number;
  /** How far the camera steps back in the middle of the way. */
  dip: number;
}

export interface Live {
  /** The page has started. */
  booted: boolean;
  /** Section that the address names. The page scrolls to it once. */
  sec: HTMLElement | null;
  /** What solve() in update.ts worked out for S. */
  R: Result;
  /** The map has to be drawn again. */
  dirty: boolean;
  fly: Flight | null;
  /** How long the clock has been waiting at the end, in ms. */
  hold: number;
  /** Pixels of the canvas per pixel of the page. */
  dpr: number;
  /** The arrival time on the map: text, place and the box that it fills. */
  RES: { s: string; x: number; y: number; b: Box } | null;
  /** The map is on the screen. */
  seen: boolean;
  /** Lasers of the satellites: 0 aims at any satellite, 1 keeps a fixed grid. */
  aim: 0 | 1;
  /** Open tab of the list of radio links. */
  airTab: string;
}
/** Left, top, width and height in pixels. */
export type Box = [x: number, y: number, w: number, h: number];

export const live: Live = {
  booted: false,
  sec: document.getElementById(location.hash.slice(1)),
  R: { mode: null, T: 0 },
  dirty: true,
  fly: null,
  hold: 0,
  dpr: 1,
  RES: null,
  seen: true,
  aim: 0,
  airTab: 'mw',
};
