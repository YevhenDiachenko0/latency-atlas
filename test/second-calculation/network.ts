// The network of links and the fastest routes, worked out from the data by the rules in the text of the page.
import type { LinkData, Medium, Point, WeatherId } from '../../src/types.ts';
import { cityIds, detour, linkData, placeIds, pointOf } from './data.ts';
import { distance, IN_AIR, IN_GLASS } from './earth.ts';

/** Which links work: towers fail in rain, shortwave in a solar storm. */
const WORKS: Record<WeatherId, Record<Medium, boolean>> = {
  clear: { mw: true, hf: true, fib: true },
  rain: { mw: false, hf: true, fib: true },
  storm: { mw: true, hf: false, fib: true },
  both: { mw: false, hf: false, fib: true },
};
export const WEATHERS: WeatherId[] = ['clear', 'rain', 'storm', 'both'];

/** One line of the map. */
export interface Connection {
  data: LinkData;
  id: string;
  a: string;
  b: string;
  medium: Medium;
  /** Length of the drawn path, and the length that belongs to the time. */
  drawn: number;
  length: number;
  /** Time from a to b and back. */
  ms: number;
  back: number;
  calculated: boolean;
  /** Share of the path at sea. */
  sea: number;
}

/** A trip over one connection in one direction. */
export interface Hop {
  from: string;
  to: string;
  ms: number;
  over: Connection;
}

export interface FastestRoute {
  ms: number;
  hops: Hop[];
}

// ---------- links

/** The time of a link that nobody publishes, by the section Method: its length and the speed of the signal. */
function lengthOf(data: LinkData, drawn: number): number {
  // The length or the time of the sea cable is known, and the land ends are added.
  const seaCable = data.cab ?? (data.cabms === undefined ? undefined : data.cabms * IN_GLASS);
  if (seaCable !== undefined) return seaCable + (data.land ?? 0) * detour.land;
  if (data.k !== undefined) return drawn * data.k;
  if (data.m !== 'fib') return drawn * detour[data.m];
  return drawn * withDetour(data.sea ?? 0, detour.sea, detour.land);
}
/** The detour of a cable that runs partly at sea and partly on land. */
export const withDetour = (sea: number, atSea: number, onLand: number): number => sea * atSea + (1 - sea) * onLand;

const isPlainCable = (data: LinkData): boolean => data.m === 'fib' && !data.stops && !data.hy;
/** A name for a pair of places that is the same in both directions. */
export const bothWays = (a: string, b: string): string => [a, b].sort().join('-');

/** Length of a line through points, or along other cables from stop to stop: of several cables the quickest. */
function drawnLength(data: LinkData, quickest: Map<string, Connection>): number {
  const line: (string | Point)[] = data.stops ?? [data.a, ...(data.via ?? []), data.b];
  let km = 0;
  for (let i = 1; i < line.length; i++) {
    const [from, to] = [line[i - 1], line[i]];
    const isBetweenStops = data.stops && typeof from === 'string' && typeof to === 'string';
    const cable = isBetweenStops ? quickest.get(bothWays(from, to)) : undefined;
    const [p, q] = [from, to].map((end) => (typeof end === 'string' ? pointOf(end) : end));
    km += cable ? cable.drawn : distance(p, q);
  }
  return km;
}

function makeConnection(data: LinkData, drawn: number): Connection {
  const speed = data.m === 'fib' ? IN_GLASS : IN_AIR;
  const usual = lengthOf(data, drawn);
  const ms = data.ms ?? usual / speed;
  // With a known time the usual length counts too, but no more than the time allows.
  const length = data.ms === undefined ? usual : Math.max(drawn, Math.min(usual, ms * speed));
  const { id, a, b, m: medium, back = ms, sea = 0 } = data;
  return { data, id, a, b, medium, drawn, length, ms, back, calculated: data.ms === undefined, sea };
}

function makeConnections(): Connection[] {
  const made = new Map<LinkData, Connection>();
  const quickest = new Map<string, Connection>();
  // First the links with a path of their own, because the others borrow it.
  for (const data of linkData.toSorted((p, q) => Number(!!p.stops) - Number(!!q.stops))) {
    const connection = makeConnection(data, drawnLength(data, quickest));
    made.set(data, connection);
    if (!isPlainCable(data)) continue;
    const name = bothWays(data.a, data.b);
    const other = quickest.get(name);
    if (!other || connection.ms < other.ms) quickest.set(name, connection);
  }
  return linkData.flatMap((data) => made.get(data) ?? []);
}

export const connections = makeConnections();

/** Cables whose time is known. */
export const knownCables = connections.filter((c) => c.medium === 'fib' && !c.calculated && !c.data.hy);

// ---------- routes

const hops: Hop[] = connections.flatMap((over) => {
  const there: Hop = { from: over.a, to: over.b, ms: over.ms, over };
  return over.data.one ? [there] : [there, { from: over.b, to: over.a, ms: over.back, over }];
});
const direct = new Map<string, Hop[]>();
for (const hop of hops) {
  if (hop.over.calculated) continue;
  const name = `${hop.from}-${hop.to}`;
  direct.set(
    name,
    [...(direct.get(name) ?? []), hop].sort((p, q) => p.ms - q.ms),
  );
}

/** Part radio and part cable counts as radio, and rain stops its towers. */
const isRadio = ({ over }: Hop): boolean => over.medium !== 'fib' || !!over.data.hy;
const worksIn = ({ over }: Hop, weather: WeatherId): boolean =>
  WORKS[weather][over.medium] && (!over.data.hy || WORKS[weather].mw);

/**
 * The quickest chain of links from one place to every other place. It goes over all links again and again until no time
 * gets shorter (Bellman and Ford). The page uses another algorithm.
 */
function quickestChains(from: string, open: Hop[]): Map<string, Hop> {
  const time = new Map(placeIds.map((id) => [id, Number.POSITIVE_INFINITY]));
  const last = new Map<string, Hop>();
  const timeTo = (id: string): number => time.get(id) ?? Number.POSITIVE_INFINITY;
  time.set(from, 0);
  let changed = true;
  while (changed) {
    changed = false;
    for (const hop of open) {
      const ms = timeTo(hop.from) + hop.ms;
      if (ms >= timeTo(hop.to)) continue;
      time.set(hop.to, ms);
      last.set(hop.to, hop);
      changed = true;
    }
  }
  return last;
}

/** Null if no chain of links leads there. */
function chainTo(to: string, from: string, last: Map<string, Hop>): FastestRoute | null {
  const chain: Hop[] = [];
  for (let place = to; place !== from; ) {
    const hop = last.get(place);
    if (!hop) return null;
    chain.unshift(hop);
    place = hop.from;
  }
  return { hops: chain, ms: chain.reduce((sum, hop) => sum + hop.ms, 0) };
}

/** Limits from DEVELOPMENT.md: how much longer a known time may be, and how much of a chain may be calculated cable. */
const LONGER = 1.06;
const LONGER_IF_ONLY_ONE_IS_RADIO = 1.1;
const MOSTLY_KNOWN = 0.15;

/**
 * The rule in the words of the page. A known time for the whole trip is shown if it is at most 6% longer than the
 * quickest chain, or if more than 15% of the chain is calculated cable. If only one of the two uses radio, more than
 * 15% must be calculated and the known time may be at most 10% longer. A time measured on an ordinary network does not
 * replace a chain with radio. If several times are known, the quickest counts.
 */
function insteadOf(chain: FastestRoute, known: Hop[]): Hop | null {
  const guessed = chain.hops.filter(({ over }) => over.calculated && over.medium === 'fib');
  const unsure = guessed.reduce((sum, hop) => sum + hop.ms, 0) / chain.ms > MOSTLY_KNOWN;
  const radio = chain.hops.some(isRadio);
  const fits = known.some((hop) => {
    if (isRadio(hop) === radio) return unsure || hop.ms <= chain.ms * LONGER;
    return unsure && hop.ms <= chain.ms * LONGER_IF_ONLY_ONE_IS_RADIO && !(radio && hop.over.data.ord);
  });
  return fits ? known[0] : null;
}

export type Routes = Map<string, FastestRoute>;

/** The route to show for every ordered pair of cities, by names such as 'nyc-lon'. */
function routesIn(weather: WeatherId): Routes {
  const routes: Routes = new Map();
  const open = hops.filter((hop) => worksIn(hop, weather));
  for (const a of cityIds) {
    const last = quickestChains(a, open);
    for (const b of cityIds) {
      const chain = a === b ? null : chainTo(b, a, last);
      if (!chain) continue;
      const known = (direct.get(`${a}-${b}`) ?? []).filter((hop) => worksIn(hop, weather));
      const instead = insteadOf(chain, known);
      routes.set(`${a}-${b}`, instead ? { ms: instead.ms, hops: [instead] } : chain);
    }
  }
  return routes;
}

const found = new Map<WeatherId, Routes>();
export function routes(weather: WeatherId): Routes {
  const all = found.get(weather) ?? routesIn(weather);
  found.set(weather, all);
  return all;
}
export function routeOf(pair: string, weather: WeatherId): FastestRoute {
  const route = routes(weather).get(pair);
  if (!route) throw new Error(`No route for ${pair}`);
  return route;
}

/** What stands in front of a time: "about", "under" or nothing. */
export function wordBefore({ hops: [first, ...others] }: FastestRoute): 'about' | 'under' | '' {
  const { calculated, data } = first.over;
  if (others.length || calculated || data.ord || data.qt) return 'about';
  return data.lim ? 'under' : '';
}
