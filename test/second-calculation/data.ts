// The data files of the page. They hold plain facts, so both calculations start from them.
import fs from 'node:fs';
import path from 'node:path';
import { ordinaryTimes } from '../../src/data/ordinary.ts';
import { hubs, places } from '../../src/data/places.ts';
import type { Facts, LinkData, OrdinaryTime, Point } from '../../src/types.ts';

const src = path.join(import.meta.dirname, '../../src');
/** The caller names the shape that src/types.ts gives for this file. */
const json = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(src, 'data', file), 'utf8')) as T;

export const linkData = json<LinkData[]>('links.json');
export const facts = json<Facts>('facts.json');
/** One-way times by satellite for each pair of cities: median, lowest, highest, and the median on the fixed grid. */
export const satelliteTimes = json<Record<string, [number, number, number, number]>>('satellite-times.json');
/** How well calculated times fit: number of cables, and the limits below and above in percent that hold eight of ten. */
export const fit = json<{ n: number; lo: number; hi: number }>('fit.json');

/** Cities, and also the places where cables meet. */
const points = new Map<string, Point>();
const names = new Map<string, string>();
for (const [id, [lon, lat, name]] of Object.entries(hubs)) {
  points.set(id, [lon, lat]);
  names.set(id, name);
}
for (const { id, n, lon, lat } of places) {
  points.set(id, [lon, lat]);
  names.set(id, n);
}
export const placeIds = [...points.keys()];
export const cityIds = places.map(({ id }) => id);

export function pointOf(id: string): Point {
  const point = points.get(id);
  if (!point) throw new Error(`src/data/places.ts has no place "${id}"`);
  return point;
}
export const nameOf = (id: string): string => names.get(id) ?? id;
/** 'nyc-lon' in words. */
export const pairName = (pair: string): string => pair.split('-').map(nameOf).join(' to ');

/** Every pair of cities once, in the order of the list. */
export const cityPairs = cityIds.flatMap((a, i) => cityIds.slice(i + 1).map((b): [string, string] => [a, b]));

/** Times on ordinary networks. The file has them there and back, so half of each is one way. */
export const ordinary = Object.entries(ordinaryTimes).map(([pair, [ms, , farEnd]]: [string, OrdinaryTime]) => {
  const [a, b] = pair.split('-');
  return { a, b, oneWay: ms / 2, farEnd };
});

/**
 * How much longer a real line is than the straight or drawn one: at sea, on land, by tower and by shortwave.
 * The page chose these numbers, so both calculations use them. They are read from the text of the file, not imported,
 * and the other tests compare them with the best fit and with the way of shortwave.
 */
export const detour = readDetour();
function readDetour(): { sea: number; land: number; mw: number; hf: number } {
  const files = ['data', 'model'].flatMap((folder) =>
    fs.readdirSync(path.join(src, folder)).map((file) => path.join(src, folder, file)),
  );
  for (const file of files.filter((name) => name.endsWith('.ts'))) {
    const text = fs.readFileSync(file, 'utf8');
    const found = /DETOUR\b[^=]*= \{\s*sea: ([\d.]+),\s*land: ([\d.]+),\s*mw: ([\d.]+),\s*hf: ([\d.]+)/.exec(text);
    if (!found) continue;
    const [sea, land, mw, hf] = found.slice(1).map(Number);
    return { sea, land, mw, hf };
  }
  throw new Error('No file in src/data or src/model says "DETOUR = { sea: …, land: …, mw: …, hf: … }"');
}
