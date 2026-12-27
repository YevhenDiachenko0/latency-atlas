// How much longer is a real cable than the line on the map? Finds one factor for the sea and one for land
// that fit best to all cables whose time is known. The page uses them for cables without a known time.
// It needs a map of land and sea: 8,192 by 4,096 pixels with one byte each, 0 for sea, from 180° west and 90° north.
import fs from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import { GLASS } from '../../src/model/geometry.ts';
import { allLinks } from '../../src/model/routes.ts';
import type { Link } from '../../src/types.ts';

const WIDTH = 8192;
const HEIGHT = 4096;

/** fit.json: n cables. Eight of ten known times lie between lo % below and hi % above the calculated one. */
export interface Fit {
  n: number;
  lo: number;
  hi: number;
}

export interface FitTask {
  /** The file with the map of land and sea. */
  mask: string;
  /** Links whose path no source confirms. They don't count. */
  unconfirmed: string[];
}

export interface FitResult {
  fit: Fit;
  /** The best factors. DETOUR in src/model/routes.ts must have the same. */
  factors: Factors;
  /** Share of each cable at sea, 0 to 1. */
  shares: Record<string, number>;
  /** How well the factors fit, in words. */
  report: string[];
}

interface Factors {
  sea: number;
  land: number;
}

/** A cable with the length of its drawn path and the part of it at sea, in km. */
interface Cable {
  link: Link;
  length: number;
  atSea: number;
}

/**
 * Here the drawn line crosses land or water, but the real cable does not. The records in research/ describe the path.
 * 1: all at sea. 0: all on land.
 */
const KNOWN_SHARES: Record<string, 0 | 1> = {
  'suz-jed-fib': 1,
  'adn-mba-fib': 1,
  'mrs-alx-fib': 1,
  'lis-sns-fib': 0,
  'pek-dlc-fib': 0,
  'can-szx-fib': 0,
  'doh-ruh-fib': 0,
  'auh-dxb-fib': 0,
};

function readMask(file: string): Uint8Array {
  const mask = fs.readFileSync(file);
  if (mask.length === WIDTH * HEIGHT) return mask;
  throw new Error(`${file} must have ${WIDTH} times ${HEIGHT} bytes, but it has ${mask.length}. Is it still packed?`);
}

function isSea(mask: Uint8Array, lon: number, lat: number): boolean {
  const x = Math.floor(((((lon + 180) % 360) + 360) % 360) * (WIDTH / 360));
  const y = Math.floor((90 - lat) * (HEIGHT / 180));
  return mask[Math.min(HEIGHT - 1, y) * WIDTH + Math.min(WIDTH - 1, x)] === 0;
}

/** Length of the drawn path at sea in km. The middle of each short piece decides for the whole piece. */
function kmAtSea({ key, geo, pts, cum }: Link, mask: Uint8Array): number {
  if (key in KNOWN_SHARES) return KNOWN_SHARES[key] * geo;
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    const [lon, lat] = pts[i - 1];
    const [nextLon, nextLat] = pts[i];
    // A piece across the date line has its middle on the other side of the Earth.
    const middle = (lon + nextLon) / 2 + (Math.abs(lon - nextLon) > 180 ? 180 : 0);
    if (isSea(mask, middle, (lat + nextLat) / 2)) sum += cum[i] - cum[i - 1];
  }
  return sum;
}

/** Known time divided by calculated time: 1 fits exactly, 0.9 is a cable that is 10% faster than calculated. */
const ratio = ({ link, length, atSea }: Cable, { sea, land }: Factors): number =>
  (link.ms * GLASS) / (atSea * sea + (length - atSea) * land);

/** Tries all factors from 1 to 1.6 at sea and from 1 to 2 on land in steps of 0.01. The error of a cable counts as a share of its time. */
function bestFactors(cables: Cable[]): { factors: Factors; error: number } {
  let factors: Factors = { sea: 1, land: 1 };
  let error = Number.POSITIVE_INFINITY;
  for (let sea = 100; sea <= 160; sea++) {
    for (let land = 100; land <= 200; land++) {
      const tried = { sea: sea / 100, land: land / 100 };
      const sum = cables.reduce((total, cable) => total + Math.abs(Math.log(ratio(cable, tried))), 0);
      if (sum / cables.length >= error) continue;
      error = sum / cables.length;
      factors = tried;
    }
  }
  return { factors, error };
}

/** The value below which this share of all values lies. The list must be sorted. */
const quantile = (sorted: number[], share: number): number => sorted[Math.round(share * (sorted.length - 1))];

const percent = (share: number): number => Math.round(share * 100);

/** One line for each kind of cable, and the cables that fit worst. A mistake in a time or a path shows up here. */
function describe(cables: Cable[], factors: Factors, error: number): string[] {
  const share = ({ atSea, length }: Cable) => atSea / length;
  const groups: [name: string, belongs: (cable: Cable) => boolean][] = [
    ['all cables', () => true],
    ['mostly at sea', (cable) => share(cable) > 0.6],
    ['sea and land', (cable) => share(cable) <= 0.6 && share(cable) > 0.25],
    ['on land, under 500 km', (cable) => share(cable) <= 0.25 && cable.length < 500],
    ['on land, 500 km and more', (cable) => share(cable) <= 0.25 && cable.length >= 500],
  ];
  const lines = groups.map(([name, belongs]) => {
    const ratios = cables
      .filter(belongs)
      .map((cable) => ratio(cable, factors))
      .sort((p, q) => p - q);
    if (!ratios.length) return `${name}: none`;
    const [low, middle, high] = [0.1, 0.5, 0.9].map((part) => quantile(ratios, part).toFixed(2));
    return `${name}: ${ratios.length}, known time divided by calculated time ${middle}, eight of ten between ${low} and ${high}`;
  });
  const sorted = cables
    .map((cable) => ({ id: cable.link.key, value: ratio(cable, factors) }))
    .sort((p, q) => p.value - q.value);
  const list = (some: typeof sorted) => some.map(({ id, value }) => `${id} ${value.toFixed(2)}`).join(', ');
  return [
    `best factors: ${factors.sea} at sea, ${factors.land} on land, mean error ${(error * 100).toFixed(1)}%`,
    ...lines,
    `fastest: ${list(sorted.slice(0, 8))}`,
    `slowest: ${list(sorted.slice(-8).reverse())}`,
  ];
}

function fitCables({ mask: file, unconfirmed }: FitTask): FitResult {
  const mask = readMask(file);
  const cables = allLinks
    .filter(({ m }) => m === 'fib')
    .map((link): Cable => ({ link, length: link.geo, atSea: kmAtSea(link, mask) }));
  const known = cables.filter(({ link }) => !link.est && !link.hy && !unconfirmed.includes(link.key));
  const { factors, error } = bestFactors(known);
  const ratios = known.map((cable) => ratio(cable, factors)).sort((p, q) => p - q);
  return {
    fit: { n: known.length, lo: percent(1 - quantile(ratios, 0.1)), hi: percent(quantile(ratios, 0.9) - 1) },
    factors,
    // Links without an id are times of ordinary networks, which links.json does not have.
    shares: Object.fromEntries(
      cables.filter(({ link }) => link.id).map(({ link, length, atSea }) => [link.id, +(atSea / length).toFixed(2)]),
    ),
    report: describe(known, factors, error),
  };
}

if (parentPort) parentPort.postMessage(fitCables(workerData));
