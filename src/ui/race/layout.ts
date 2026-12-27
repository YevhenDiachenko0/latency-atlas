// The plan of the race: which lanes it has, where they stand, and how time becomes a place on the canvas.
// In the side view all lanes share one time axis. In the simple view all lanes are equally long, and the dots differ in speed.
import { WEATHERS } from '../../model/routes.ts';
import type { LinkRoute, Route, SatelliteStats } from '../../types.ts';
import type { Pen } from '../canvas.ts';
import { $, calm } from '../dom.ts';
import { S, type ShockResult, type TradeResult } from '../state.ts';
import { wishBlocked } from '../update.ts';

interface LanePlace {
  /** Top and height in pixels. */
  y: number;
  h: number;
}
interface WayPlace extends LanePlace {
  /** This weather stops the message. */
  dead: boolean;
  /** Filled by side.ts: the height of the ground under a radio path, or of the cable, at regular steps. */
  profile: number[];
}
/** The straight line at the speed of light. */
export interface LightLane extends WayPlace {
  k: 'light';
  r: Route;
}
export interface SatelliteLane extends WayPlace {
  k: 'sat';
  r: SatelliteStats;
}
/** A radio link that physics would allow where none is known. */
export interface WishLane extends WayPlace {
  k: 'wish';
  r: Route;
}
/** The fastest route with radio, or the one that the weather has cut. */
export interface AirLane extends WayPlace {
  k: 'air';
  r: LinkRoute;
}
export interface CableLane extends WayPlace {
  k: 'glass';
  r: LinkRoute;
}
/** The time axis with all cities that the news reaches. */
export interface NewsLane extends LanePlace {
  k: 'hits';
  r: null;
}
export type RadioLane = WishLane | AirLane;
export type WayLane = LightLane | SatelliteLane | RadioLane | CableLane;
export type Lane = WayLane | NewsLane;

interface RaceView {
  mode: 'trade' | 'shock';
  /** The side view, or for news the view with more names. */
  deep: boolean;
  /** Little room: short texts, or even the text above the line. */
  small: boolean;
  stack: boolean;
  /** Longest time on the axis in ms. */
  longest: number;
}
export interface Race extends RaceView {
  /** Size of the canvas in pixels. */
  w: number;
  h: number;
  /** Left and right end of the time axis in pixels. */
  left: number;
  right: number;
  lanes: Lane[];
  /** All lanes of the simple view are equally long. Without motion their length shows the time. */
  even: boolean;
  /** Whether the window has room for the side view of this race. */
  roomForSide: boolean;
}

/** Height in pixels of a lane in the simple view. With the text above the line it is between the other two. */
const SLIM = 21;
const LOWEST_STACKED = 24;
const HIGHEST_STACKED = 33;
/** Free pixels between the sentence and the lanes. */
const BELOW_SENTENCE = 8;

/** Spreads the lanes over the room between the sentence and the buttons, so that they never touch the sentence, however many lines it has. Returns their height. */
function stackLanes(lanes: Lane[]): number {
  const sentence = $('why').getBoundingClientRect().bottom + BELOW_SENTENCE;
  const buttons = $('row').getBoundingClientRect().top - parseFloat(getComputedStyle($('foot')).rowGap);
  const share = Math.floor((buttons - sentence) / lanes.length);
  const h = Math.max(LOWEST_STACKED, Math.min(HIGHEST_STACKED, share));
  for (const [i, lane] of lanes.entries()) {
    lane.y = i * h;
    lane.h = h;
  }
  return lanes.length * h;
}

/** Room on the left for the names, in pixels. */
function leftMargin(view: RaceView): number {
  if (view.deep || view.mode === 'shock') return 10;
  if (view.stack) return 4;
  return view.small ? 96 : 142;
}
/** Room on the right for the times, in pixels. */
function rightMargin(view: RaceView): number {
  if (view.deep) return view.small ? 88 : 116;
  if (view.mode === 'shock') return 100;
  if (view.stack) return 6;
  // Times from 100 ms have one more digit, and the word "simulated" is longer than "about".
  if (view.small) return (S.theory ? 136 : 122) + (view.longest >= 99.9 ? 8 : 0);
  return 170;
}

/** What stands above and below the side view: the answer with its sentence, and the row of buttons. In pixels. */
const AROUND_SIDE_VIEW = 310;

/** Plans the race for a canvas of this width. The side view of six ways can be too high for the window, and on a narrow canvas its words don't fit. */
export function planRace(R: TradeResult | ShockResult, w: number): Race {
  const side = planView(R, w, true);
  const roomForSide = w >= 240 && innerHeight >= Math.max(600, side.h + AROUND_SIDE_VIEW);
  return { ...(S.sideView && roomForSide ? side : planView(R, w, false)), roomForSide };
}

/** The race from the side (`deep`) or as thin lines. */
function planView(R: TradeResult | ShockResult, w: number, deep: boolean): Omit<Race, 'roomForSide'> {
  const small = w < 560;
  const stack = !deep && R.mode === 'trade' && w < 262;
  const view: RaceView = { mode: R.mode, deep, small, stack, longest: R.T };
  const lanes: Lane[] = [];
  let y = deep ? 24 : 0;
  // `height` counts in the side view only.
  const place = (height: number): LanePlace => {
    const h = deep ? height : SLIM;
    const lanePlace = { y, h };
    y += h;
    return lanePlace;
  };
  const way = (height: number, dead = false): WayPlace => ({ ...place(height), dead, profile: [] });
  const addRadio = (r: LinkRoute, dead: boolean): void => {
    const onlyCable = r.legs.every((leg) => leg.m === 'fib');
    lanes.push({ k: 'air', r, ...way(onlyCable ? 66 : 88, dead) });
  };
  if (R.mode === 'trade') {
    lanes.push({ k: 'light', r: R.light, ...way(27) });
    if (R.sat) lanes.push({ k: 'sat', r: R.sat, ...way(41) });
    if (R.wish) lanes.push({ k: 'wish', r: R.wish, ...way(88, wishBlocked(R.wish)) });
    if (S.actual) {
      if (R.dead) addRadio(R.dead, true);
      if (R.best !== R.glass) addRadio(R.best, false);
      if (R.cable) lanes.push({ k: 'glass', r: R.cable, ...way(small ? 84 : 72) });
    }
  } else {
    const h = !deep ? 72 : small ? 150 : 168;
    lanes.push({ k: 'hits', r: null, y, h });
    y += h;
  }
  if (stack) y = stackLanes(lanes);
  return {
    ...view,
    w,
    h: y + (deep ? 8 : 0),
    left: leftMargin(view),
    right: w - rightMargin(view),
    lanes,
    even: !calm,
  };
}

/** Where a time stands on the axis. */
export const xAt = (race: Race, ms: number): number => race.left + (ms / race.longest) * (race.right - race.left);
/** Where the message of a lane is at time t. */
export function xInLane(race: Race, lane: WayLane, t: number): number {
  if (race.deep || !race.even) return xAt(race, t);
  return race.left + Math.min(1, t / lane.r.ms) * (race.right - race.left);
}

/** Steps for the numbers on the time axis, so that there are at most seven. */
const NICE_STEPS = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];
export const niceStep = (longest: number): number => NICE_STEPS.find((step) => longest / step <= 7.5) ?? 50;

/** The name of a lane. */
export function laneName(lane: WayLane): string {
  switch (lane.k) {
    case 'light':
      return 'Light limit';
    case 'sat':
      return 'Satellites';
    case 'glass':
      return 'Cable';
    case 'wish':
      return lane.r.legs[0].m === 'hf' ? 'Shortwave' : 'Microwave';
    case 'air': {
      const media = new Set(lane.r.legs.map((leg) => leg.m));
      if (media.has('fib')) return 'Radio + cable';
      if (media.size > 1) return 'Radio';
      return media.has('mw') ? 'Microwave' : 'Shortwave';
    }
  }
}
/** What stops the message on a lane in this weather. */
export function blockedBy(lane: RadioLane): string {
  const weather = WEATHERS[S.weather];
  if (lane.k === 'wish') return lane.r.legs[0].m === 'hf' ? 'storm blocks it' : 'rain blocks it';
  const rain = !weather.mw && lane.r.legs.some((leg) => leg.m === 'mw' || leg.E.hy);
  const storm = !weather.hf && lane.r.legs.some((leg) => leg.m === 'hf');
  if (rain && storm) return 'blocked';
  return rain ? 'rain blocks it' : 'storm blocks it';
}

// ---------- strokes that both views use
/** A curve from x0 to x1 with a point every `step` pixels. */
export function strokeCurve(pen: Pen, x0: number, x1: number, step: number, yAt: (x: number) => number): void {
  pen.beginPath();
  pen.moveTo(x0, yAt(x0));
  for (let x = x0 + step; x <= x1; x += step) pen.lineTo(x, yAt(x));
  pen.stroke();
}
