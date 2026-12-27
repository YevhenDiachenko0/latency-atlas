// The direct radio link that physics would allow between two cities, and what is known about a real one.
import { DATA } from '../../data/index.ts';
import { relief } from '../../map/earth.ts';
import { AIR, greatCircle, kmBetween } from '../../model/geometry.ts';
import { city, DETOUR, linksFrom, pointOf } from '../../model/routes.ts';
import type { Point, RadioRow } from '../../types.ts';

export interface IdealLink {
  k: 'mw' | 'hf';
  ms: number;
  /** What it is, and what is known about a real one. */
  say: string;
}

/** Even a line of towers as straight as possible is a little longer than the shortest path. */
const TOWER_DETOUR = 1.015;
/** Two towers can stand at most about this far apart, in km, so a line cannot cross more water. */
const WIDEST_WATER = 90;
/** Only on routes longer than this, in km, we say what shortwave could do. */
const SHORTEST_SHORTWAVE = 1500;

/** The longest stretch of water on the straight way, in km. */
function widestWater(from: Point, to: Point, distance: number): number {
  const points = greatCircle(from, to, Math.ceil(distance / 8));
  const step = distance / points.length;
  let widest = 0;
  let water = 0;
  for (const [lon, lat] of points) {
    water = relief.land(lon, lat) ? 0 : water + step;
    widest = Math.max(widest, water);
  }
  return widest;
}

const hasLink = (from: string, to: string, medium: 'mw' | 'hf'): boolean =>
  (linksFrom[from] ?? []).some(([end, link]) => end === to && link.m === medium);

type State = NonNullable<RadioRow['st']>;
/** The row about this pair in the list of radio links that no route uses. */
function rowOf(a: string, b: string, medium: 'mw' | 'hf', state: State): RadioRow | undefined {
  const names = [`${city[a].n} to ${city[b].n}`, `${city[b].n} to ${city[a].n}`];
  // A planned shortwave link counts in one direction only. Tower lines work both ways.
  const bothWays = medium === 'mw' || state !== 'planned';
  return DATA.air.find(
    (row) =>
      row.k === medium &&
      row.st === state &&
      ((row.a === a && row.b === b) ||
        (bothWays && row.a === b && row.b === a) ||
        (row.name !== undefined && names.includes(row.name))),
  );
}

function aboutTowers(a: string, b: string): string {
  const gone = rowOf(a, b, 'mw', 'gone');
  if (gone) return gone.say || 'A real line worked here once, but its operator no longer lists it.';
  if (rowOf(a, b, 'mw', 'never')) return 'One was announced, but we didn’t find it in service.';
  if (rowOf(a, b, 'mw', 'seen')) return 'A tower owner says it helped build one, but names no operator.';
  return 'We found no public record of a complete line.';
}
function aboutShortwave(a: string, b: string): string {
  const planned = rowOf(a, b, 'hf', 'planned');
  if (planned) return `The operator Raft lists one as planned, ${planned.t}.`;
  return hasLink(b, a, 'hf') ? 'We found one only in the other direction.' : 'We found none.';
}

function work(a: string, b: string): IdealLink | null {
  const from = pointOf(a);
  const to = pointOf(b);
  const distance = kmBetween(from, to);
  if (widestWater(from, to, distance) < WIDEST_WATER) {
    if (hasLink(a, b, 'mw')) return null;
    const say = `A straight line of towers, in theory. ${aboutTowers(a, b)}`;
    return { k: 'mw', ms: (distance * TOWER_DETOUR) / AIR, say };
  }
  if (distance <= SHORTEST_SHORTWAVE || hasLink(a, b, 'hf')) return null;
  const say = `A direct shortwave link, in theory. ${aboutShortwave(a, b)} Real links need several milliseconds more.`;
  return { k: 'hf', ms: (distance * DETOUR.hf) / AIR, say };
}

const known = new Map<string, IdealLink | null>();

/** The best that a radio link could do where none works today. Null if one works, if none is possible, and until the map of land and sea has loaded. */
export function idealSpeeds(a: string, b: string): IdealLink | null {
  if (!relief.coasts) return null;
  const key = `${a}-${b}`;
  let link = known.get(key);
  if (link === undefined) {
    link = work(a, b);
    known.set(key, link);
  }
  return link;
}
