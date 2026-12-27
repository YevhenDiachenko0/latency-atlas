// Keeps the words on the map calm. While the map moves, each word stays on its side and no new one comes. Words fade in and out, and glide to another side.
import { sharedSpot } from '../ui/canvas.ts';
import { calm } from '../ui/dom.ts';
import { wake } from '../ui/frames.ts';
import { type Flight, live } from '../ui/state.ts';
import type { Label } from './names.ts';
import { cam, project } from './projection.ts';

// ---------- does the map move?

/** The map rests when the hand hasn't moved it for this time, in ms. */
const REST = 140;
let alarm = 0;
/** True during a flight and while the visitor moves the map. For the hand it also asks for one more drawing, at rest. */
function mapMoves(): boolean {
  if (live.flight) return true;
  const left = live.movedAt + REST - performance.now();
  if (left <= 0) return false;
  clearTimeout(alarm);
  alarm = setTimeout(() => {
    live.dirty = true;
  }, left + 5);
  return true;
}

let moving = false;
/** Whether the map moved when the words were placed. */
export const isMoving = (): boolean => moving;

// ---------- where each word stands

/** The place that each word took in the last drawing, as a number in its list of places. */
let taken = new Map<string, number>();
/** The same for the drawing that is under way. */
let next = new Map<string, number>();
/** The words that have to stand on the map. */
const always = new Set<string>();

interface Choice<T> {
  key: string;
  /** All places for this word, always in the same order. */
  places: T[];
  /** The word may stay at this place while the map moves. */
  holds: (place: T) => boolean;
  /** The word may stay at this place when the map rests. */
  fits: (place: T) => boolean;
  /** The best place, for a word that is new or can't stay. */
  best: () => T | null | undefined;
  /** The word stands on the map at all times. */
  must?: boolean;
}
/** Picks a place for a word. It stays where it was if it can. */
export function choosePlace<T>({ key, places, holds, fits, best, must }: Choice<T>): T | null {
  if (must) always.add(key);
  const last = taken.get(key);
  if (last !== undefined && last < places.length && (moving ? holds : fits)(places[last])) {
    next.set(key, last);
    return places[last];
  }
  // A word that has to go doesn't come back before the map rests.
  if (moving && !must) return null;
  const found = best() ?? null;
  if (found !== null) next.set(key, places.indexOf(found));
  return found;
}

function placeOnce(placeAll: () => void): void {
  next = new Map();
  always.clear();
  placeAll();
  taken = next;
}
/** The flight whose end is planned already. */
let planned: Flight | null = null;
/**
 * Runs `placeAll`, which finds a place for every word with choosePlace().
 * At the start of a flight it runs once more for the end of the flight. So the words take their last sides at once, and those that won't stay go at once.
 */
export function placeCalmly(placeAll: () => void): void {
  const { flight } = live;
  if (flight && flight !== planned) {
    const before = { ...cam };
    const old = taken;
    moving = false;
    Object.assign(cam, flight.to);
    placeOnce(placeAll);
    Object.assign(cam, before);
    for (const key of taken.keys()) if (!old.has(key) && !always.has(key)) taken.delete(key);
  }
  planned = flight;
  moving = mapMoves();
  placeOnce(placeAll);
}

// ---------- how words come, go and glide

/** Times in ms. */
const FADE_IN = 260;
const FADE_OUT = 160;
const GLIDE = 70;
/** A word that finds its new place farther away than this, in pixels, appears there instead of gliding. */
const LONGEST_GLIDE = 90;

/** The next opacity of something that comes or goes, `dt` ms later. */
export function fade(opacity: number, visible: boolean, dt: number): number {
  if (calm) return Number(visible);
  const result = Math.max(0, Math.min(1, opacity + (visible ? dt / FADE_IN : -dt / FADE_OUT)));
  if (result !== Number(visible)) wake();
  return result;
}

/** A word as it stands on the screen at this moment. */
export interface Word {
  label: Label;
  x: number;
  y: number;
  /** The place of its point on the ground. */
  atX: number;
  atY: number;
  opacity: number;
}
const words = new Map<string, Word>();

/** Moves the point of a word to where it is now. False if it's out of sight. */
function follow(word: Word): boolean {
  const { lon, lat, alt } = word.label.at;
  project(lon, lat, alt, sharedSpot);
  word.x += sharedSpot.x - word.atX;
  word.y += sharedSpot.y - word.atY;
  word.atX = sharedSpot.x;
  word.atY = sharedSpot.y;
  return sharedSpot.v > 0;
}
/** Gives a word its new place. */
function moveTo(word: Word, label: Label, dt: number): void {
  const wayX = label.x - word.x;
  const wayY = label.y - word.y;
  const way = Math.hypot(wayX, wayY);
  if (way > LONGEST_GLIDE) word.opacity = 0;
  const glides = !calm && way > 0.5 && way <= LONGEST_GLIDE;
  const share = glides ? 1 - Math.exp(-dt / GLIDE) : 1;
  word.label = label;
  word.x += wayX * share;
  word.y += wayY * share;
  word.atX = label.at.x;
  word.atY = label.at.y;
  if (glides) wake();
}

/** Moves all words on by `dt` ms and returns them. */
export function moveWords(labels: Label[], dt: number): Iterable<Word> {
  const staying = new Set<string>();
  for (const label of labels) {
    // An empty label only keeps a place free.
    if (!label.n) continue;
    staying.add(label.key);
    const { x, y, at } = label;
    const word = words.get(label.key) ?? { label, x, y, atX: at.x, atY: at.y, opacity: 0 };
    words.set(label.key, word);
    follow(word);
    moveTo(word, label, dt);
    word.opacity = fade(word.opacity, true, dt);
  }
  for (const [key, word] of words) {
    if (staying.has(key)) continue;
    word.opacity = fade(word.opacity, false, dt);
    if (!follow(word) || !word.opacity) words.delete(key);
  }
  return words.values();
}
