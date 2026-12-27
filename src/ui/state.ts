// What the visitor has chosen (S), and what the page works out from it while it runs (live).
import type { Aim } from '../map/projection.ts';
import { sunAt } from '../model/sun.ts';
import type {
  Link,
  LinkRoute,
  Medium,
  MediumChoice,
  Mode,
  Route,
  SatelliteRoute,
  SatelliteStats,
  Vector,
  WeatherId,
} from '../types.ts';
import { calm } from './dom.ts';
import { wake } from './frames.ts';

/** 0 is the flat map, 1 is the globe. */
export type View = 0 | 1;
export type Region = 'world' | 'us' | 'eu' | 'asia';
/** The two parts of the card of one route. The other two cards have only one part. */
export type Panel = 'sources' | 'details';

export interface State {
  /** The two cities. In the mode shock only a counts. */
  a: string;
  b: string;
  /** Weather. */
  weather: WeatherId;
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
  lane: string | null;
  /** The open menu. */
  menu: 'from' | 'to' | 'famous' | null;
  /** Mouse on the map in pixels. */
  pointer: [x: number, y: number] | null;
  /** Points to the sun. */
  sun: Vector;
  /** The kind of link that the visitor wants to see. A pair of cities without this kind shows all. */
  medium: MediumChoice;
  /** Shown in the mode trade: what is built, and what exists only in theory. Light always shows. */
  actual: boolean;
  theory: boolean;
  /** The view now, the last choice in each mode, and a choice for this pair only. */
  view: View;
  views: Partial<Record<Mode, View>>;
  viewOfPair: View | null;
  /** Part of the world in the mode radio. */
  region: Region;
  /** Moment when the message arrived, and how many ms the clock still runs slowly after it. */
  arrivedAt: number;
  slowLeft: number;
  /** The race shows the side view. */
  sideView: boolean;
  /** The part of the card that is open. */
  panel: Panel | null;
  /** The visitor has turned the globe by hand, so it no longer turns by itself. */
  turnedByHand: boolean;
  /** The globe shows the far side, where the news arrives last. */
  farSide: boolean;
  /** Time for the dots on the radio links, which never stop. */
  radioTime: number;
  /** Moment of the last change of weather. */
  weatherSince: number;
}
export const S: State = {
  a: 'nyc',
  b: 'lon',
  weather: 'clear',
  mode: 'trade',
  play: !calm,
  pace: 1,
  t: calm ? 1e9 : 0,
  hover: null,
  pick: null,
  lane: null,
  menu: null,
  pointer: null,
  sun: sunAt(Date.now()),
  medium: 'all',
  actual: true,
  theory: false,
  view: 1,
  views: {},
  viewOfPair: null,
  region: 'world',
  arrivedAt: 0,
  slowLeft: 0,
  sideView: false,
  panel: null,
  turnedByHand: false,
  farSide: false,
  radioTime: 0,
  weatherSince: Number.NEGATIVE_INFINITY,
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
  a: string;
  b: string;
  weather: WeatherId;
  /** The kind of link that counts for this pair, and the kinds that it has. */
  medium: MediumChoice;
  kinds: Medium[];
  /** Longest time that the clock shows. */
  T: number;
  light: Route;
  /** Fastest route with the chosen links in this weather. The same object as `glass` if no radio helps. */
  best: LinkRoute;
  /** Fastest route with the chosen links in clear weather, and by cable alone. */
  clear: LinkRoute;
  glass: LinkRoute;
  /** The best cable, if the map shows it. It doesn't beside radio that the visitor wants to see alone. */
  cable: LinkRoute | null;
  /** Fastest route with all links in this weather. The same object as `best` if the choice doesn't cost any time. */
  fastest: LinkRoute;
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
  medium: MediumChoice;
  T: number;
  hits: Hit[];
}
/** Mode radio: the chosen links, and those of them that carry a dot, with a shift `o` so that the dots don't start together. */
export interface RadioResult {
  mode: 'radio';
  medium: MediumChoice;
  T: number;
  links: Link[];
  moving: (LinkRoute & { o: number })[];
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
  /** Goes around the Earth in this direction and not the short way: 1 is east, -1 is west. */
  onward?: 1 | -1;
}

export interface Live {
  /** The page has started. */
  booted: boolean;
  /** What solve() in update.ts worked out for S. */
  R: Result;
  /** The still layer and the Earth have to be drawn again. Setting this also asks for a frame. */
  dirty: boolean;
  flight: Flight | null;
  /** Moment when the visitor last moved the map by hand. */
  movedAt: number;
  /** How long the clock has been waiting at the end, in ms. */
  hold: number;
  /** Pixels of the canvas per pixel of the page. */
  dpr: number;
  /** The arrival time on the map: text, place and the box that it fills. */
  arrivalLabel: { s: string; x: number; y: number; b: Box } | null;
  /** The map is on the screen. */
  seen: boolean;
  /** Everything that loads after the start is there. */
  loaded: boolean;
}
/** Left, top, width and height in pixels. */
export type Box = [x: number, y: number, w: number, h: number];

let dirty = true;
export const live: Live = {
  booted: false,
  R: { mode: null, T: 0 },
  get dirty() {
    return dirty;
  },
  set dirty(value) {
    dirty = value;
    if (value) wake();
  },
  flight: null,
  movedAt: Number.NEGATIVE_INFINITY,
  hold: 0,
  dpr: 1,
  arrivalLabel: null,
  seen: true,
  loaded: false,
};
