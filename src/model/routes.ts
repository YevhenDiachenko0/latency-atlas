// Turns the list of links into a network and finds the fastest route for each kind of weather.
import fit from '../data/fit.json' with { type: 'json' };
import { DATA } from '../data/index.ts';
import type {
  City,
  Leg,
  LegPath,
  Line,
  Link,
  LinkData,
  LinkLeg,
  LinkRoute,
  Medium,
  MediumChoice,
  NewLeg,
  Note,
  OrdinaryTime,
  PathMedium,
  PathPoint,
  Point,
  Route,
  WeatherId,
} from '../types.ts';
import { AIR, cableLine, EARTH_RADIUS, GLASS, kmBetween, LIGHT, smoothLine, wrapLongitude } from './geometry.ts';

export interface Weather {
  /** Name. */
  n: string;
  /** 1 if microwave towers and shortwave work in this weather. */
  mw: 0 | 1;
  hf: 0 | 1;
}
export const WEATHERS: Record<WeatherId, Weather> = {
  clear: { n: 'Clear sky', mw: 1, hf: 1 },
  rain: { n: 'Heavy rain on the towers', mw: 0, hf: 1 },
  storm: { n: 'Solar storm', mw: 1, hf: 0 },
  both: { n: 'Rain and solar storm', mw: 0, hf: 0 },
};
/** Checks the name of a weather that a button or an address carries. */
export const isWeather = (name: string | undefined): name is WeatherId =>
  name !== undefined && Object.hasOwn(WEATHERS, name);

/** Name and color of each medium. */
export const MEDIA: Record<PathMedium, { n: string; c: string }> = {
  mw: { n: 'Microwave towers', c: '#ff5c8a' },
  hf: { n: 'Shortwave radio', c: '#ffb877' },
  fib: { n: 'Fiber-optic cable', c: '#8fd3ff' },
  sat: { n: 'Laser satellites', c: '#a98dff' },
  light: { n: 'Light in a straight line', c: '#ffffff' },
};

/** All cities by their id. It has no prototype, so a wrong id from the address bar never finds anything. */
export const city: Record<string, City> = Object.assign(
  Object.create(null),
  Object.fromEntries(DATA.cities.map((c) => [c.id, c])),
);

/** Place of a city or a hub on the map. */
export function pointOf(id: string): Point {
  const { lon, lat } = city[id] ?? { lon: DATA.nodes[id][0], lat: DATA.nodes[id][1] };
  return [lon, lat];
}

/** Name of the place where the computers are. */
export const placeName = (id: string): string => (city[id] ? city[id].site || city[id].n : DATA.nodes[id][2]);

/** How much longer a real line is than the straight or drawn one. Sea and land were fitted by tools/data/fit.ts to all cables whose time is known. idealMw is a line of towers as straight as possible. */
export const DETOUR = { sea: 1.15, land: 1.5, mw: 1.03, hf: 1.044, idealMw: 1.015 };
/** The result of that fit: n cables. Eight of ten known times lie between lo % below and hi % above the calculated one. */
export const FIT = fit;

const detour = (e: LinkData): number => {
  if (e.k) return e.k;
  if (e.m !== 'fib') return DETOUR[e.m];
  const sea = e.sea ?? 0;
  return sea * DETOUR.sea + (1 - sea) * DETOUR.land;
};

/** All links, also those that no route uses. */
export const allLinks: Link[] = [];
/** For each place the places that it reaches directly, with the link. */
export const linksFrom: Record<string, [to: string, link: Link][]> = {};

// ---------- from the data to a link

/** The fastest cable between two places that has a path of its own. */
function cableBetween(p: string, q: string): Link {
  const joins = (e: Link) => (e.a === p && e.b === q) || (e.b === p && e.a === q);
  const [fastest] = allLinks.filter((e) => !e.stops && !e.hy && e.m === 'fib' && joins(e)).sort((u, v) => u.ms - v.ms);
  if (!fastest) throw new Error(`links.json: a link stops at ${p} and ${q}, but no cable joins the two`);
  return fastest;
}

/** Follows the drawn links between the stops. Free points between two places form one line. */
function pathOverStops(stops: (string | Point)[]): Line {
  const pts: Point[] = [];
  const cum: number[] = [];
  let from = 0;
  while (from < stops.length - 1) {
    let to = from + 1;
    while (typeof stops[to] !== 'string') to++;
    const start = stops[from];
    const end = stops[to];
    const link =
      to === from + 1 && typeof start === 'string' && typeof end === 'string' ? cableBetween(start, end) : null;
    const line = link ?? cableLine(stops.slice(from, to + 1).map((s) => (typeof s === 'string' ? pointOf(s) : s)));
    const length = link ? link.geo : line.cum[line.cum.length - 1];
    const backward = link !== null && link.a !== start;
    const before = cum.length ? cum[cum.length - 1] : 0;
    const n = line.pts.length;
    // The first point of every later piece is already there: it's the last point of the piece before.
    for (let j = from ? 1 : 0; j < n; j++) {
      const k = backward ? n - 1 - j : j;
      pts.push(line.pts[k]);
      cum.push(before + (backward ? length - line.cum[k] : line.cum[k]));
    }
    from = to;
  }
  return { pts, cum, km: cum[cum.length - 1] };
}

function pathOf(e: LinkData): Line {
  if (e.stops) return pathOverStops(e.stops);
  const points = [pointOf(e.a), ...(e.via ?? []), pointOf(e.b)];
  return e.m === 'fib' ? cableLine(points) : smoothLine(points);
}

function join(from: string, to: string, link: Link): void {
  linksFrom[from] ??= [];
  linksFrom[from].push([to, link]);
}

/** Adds a link to the network. If no time is known, it's calculated from the length. */
function addLink(e: LinkData, path = pathOf(e), src?: string): void {
  const speed = e.m === 'fib' ? GLASS : AIR;
  const seaCable = e.cabms ? e.cabms * GLASS : e.cab;
  let len = seaCable ? seaCable + (e.land ?? 0) * DETOUR.land : path.km * detour(e);
  const ms = e.ms ?? len / speed;
  const est = e.ms === undefined;
  // A known time also limits the length: never shorter than the drawn path, never faster than light in the medium.
  if (!est) len = Math.max(path.km, Math.min(len, ms * speed));
  const link: Link = {
    ...e,
    i: allLinks.length,
    key: e.id,
    pts: path.pts,
    cum: path.cum,
    geo: path.km,
    len,
    est,
    ms,
    back: e.back ?? ms,
    off: false,
    src,
  };
  allLinks.push(link);
  join(link.a, link.b, link);
  if (!link.one) join(link.b, link.a, link);
}

// ---------- search

/** Does a link work in this weather? */
export function works(e: { m: PathMedium; hy?: number }, weather: Weather): boolean {
  if ((e.m === 'mw' || e.hy) && !weather.mw) return false;
  return e.m !== 'hf' || weather.hf === 1;
}

interface Tree {
  /** Shortest time to each place. */
  time: Record<string, number>;
  /** The place before it on the fastest way, and the link between the two. */
  prev: Record<string, [place: string, link: Link]>;
}
const trees = new Map<string, Tree>();

/** Shortest times from one place to all others in one kind of weather (Dijkstra's algorithm). */
function tree(from: string, weatherId: WeatherId): Tree {
  const key = from + weatherId;
  const known = trees.get(key);
  if (known) return known;
  const weather = WEATHERS[weatherId];
  const time: Record<string, number> = { [from]: 0 };
  const prev: Tree['prev'] = {};
  // Places that are reached but not finished, in the order in which they were found.
  const open = [from];
  while (open.length) {
    let first = 0;
    for (let i = 1; i < open.length; i++) if (time[open[i]] < time[open[first]]) first = i;
    const [next] = open.splice(first, 1);
    for (const [to, link] of linksFrom[next] ?? []) {
      if (!works(link, weather)) continue;
      const t = time[next] + (link.a === next ? link.ms : link.back);
      if (t < (time[to] ?? Number.POSITIVE_INFINITY)) {
        if (time[to] === undefined) open.push(to);
        time[to] = t;
        prev[to] = [next, link];
      }
    }
  }
  const result = { time, prev };
  trees.set(key, result);
  return result;
}

const legOver = (E: Link, from: string, to: string): NewLeg<LinkLeg> => ({
  from,
  to,
  E,
  m: E.m,
  ms: E.a === from ? E.ms : E.back,
  len: E.len,
  rev: E.a !== from,
});
const isRadio = (legs: NewLeg<LinkLeg>[]): boolean => legs.some((l) => l.m !== 'fib' || l.E.hy);

/**
 * The link that replaces our chain of links, if there is one.
 * A known time for the whole trip replaces the chain when it is at most 6% longer, or when more than 15% of the chain is calculated cable.
 * If only one of the two uses radio, more than 15% must be calculated and the known time at most 10% longer.
 * A time from an ordinary network never replaces a chain with radio.
 */
function directInstead(chain: NewLeg<LinkLeg>[], ms: number, a: string, b: string, weather: Weather) {
  const calculated = chain.reduce((sum, l) => sum + (l.E.est && l.m === 'fib' ? l.ms : 0), 0) / ms > 0.15;
  const radio = isRadio(chain);
  const direct = (linksFrom[a] ?? [])
    .filter(([to, link]) => to === b && !link.est && works(link, weather))
    .map(([, link]) => legOver(link, a, b))
    .sort((p, q) => p.ms - q.ms);
  const first = direct.find((leg) =>
    isRadio([leg]) === radio
      ? calculated || leg.ms <= ms * 1.06
      : calculated && leg.ms <= ms * 1.1 && !(leg.E.ord && radio),
  );
  // Then the quickest published link of this pair counts, also if the first one was measured on an ordinary network.
  return first && (direct.find((leg) => !leg.E.ord && leg.ms <= first.ms) ?? first);
}

/** The fastest route from a to b. Cable joins all cities, so there is always one. */
export function route(a: string, b: string, weatherId: WeatherId): LinkRoute {
  const { time, prev } = tree(a, weatherId);
  if (time[b] === undefined) throw new Error(`No route from ${a} to ${b}`);
  const chain: NewLeg<LinkLeg>[] = [];
  for (let to = b; to !== a; to = prev[to][0]) chain.unshift(legOver(prev[to][1], prev[to][0], to));
  const direct = directInstead(chain, time[b], a, b, WEATHERS[weatherId]);
  const legs = direct ? [direct] : chain;
  const est = legs.some((l) => l.E.est || l.E.qt || l.E.ord);
  const sum = legs.length > 1;
  return routeFromLegs(legs, {
    ms: direct ? direct.ms : time[b],
    len: legs.reduce((total, l) => total + l.len, 0),
    air: isRadio(legs),
    est,
    sum,
    lim: !est && !sum && !!legs[0].E.lim,
  });
}

// ---------- one kind of link alone

/** Is this link one of those that the visitor wants to see? */
export function isChosen({ m, hy }: Link, medium: MediumChoice): boolean {
  if (medium === 'all') return true;
  return medium === (hy ? 'mw' : m);
}

/** The weather that leaves the links of the chosen kind and all cables. Without shortwave it's the same as in a solar storm, without towers as in heavy rain. */
export function weatherWithOnly(medium: MediumChoice, weatherId: WeatherId): WeatherId {
  const weather = WEATHERS[weatherId];
  const towers = weather.mw && (medium === 'all' || medium === 'mw');
  const shortwave = weather.hf && (medium === 'all' || medium === 'hf');
  if (towers) return shortwave ? 'clear' : 'storm';
  return shortwave ? 'rain' : 'both';
}

/** The kinds of links that the visitor can choose from between two cities. Each carries the message for at least a part of the way. None if no radio is faster than cable. */
export function kindsBetween(a: string, b: string): Medium[] {
  if (!route(a, b, 'clear').air) return [];
  const kinds: Medium[] = ['mw', 'hf', 'fib'];
  return kinds.filter((kind) => route(a, b, weatherWithOnly(kind, 'clear')).legs.some(({ E }) => isChosen(E, kind)));
}

// ---------- the way of a message, for drawing

/** Height of the layer of the ionosphere that throws shortwave back, in Earth radii. */
const IONOSPHERE = 300 / EARTH_RADIUS;
/** Longest bounce of shortwave and usual distance between two towers, in km. */
const LONGEST_BOUNCE = 3400;
const TOWER_DISTANCE = 55;

function hopsOf(m: PathMedium, E: LegPath): number {
  if (m === 'hf') return Math.ceil(E.geo / LONGEST_BOUNCE);
  if (m === 'mw') return Math.max(1, Math.round(E.hopN || E.geo / TOWER_DISTANCE));
  return 0;
}
/** Shortwave goes up and down once for every hop. */
const bounce = (share: number, hops: number): number => IONOSPHERE * Math.sin(Math.PI * ((share * hops) % 1));

type RouteFacts<L extends Leg> = Omit<Route<L>, 'legs' | 'P'>;

/** The points of all legs with place, height and time. */
function pointsAlong(legs: Leg[]): PathPoint[] {
  const points: PathPoint[] = [];
  legs.forEach(({ E, m, ms, rev, t0, hops }, li) => {
    const n = E.pts.length;
    for (let i = 0; i < n; i++) {
      const j = rev ? n - 1 - i : i;
      const f = rev ? 1 - E.cum[j] / E.geo : E.cum[j] / E.geo;
      const [lon, lat] = E.pts[j];
      points.push({ lon, lat, t: t0 + f * ms, li, f, alt: m === 'hf' ? bounce(f, hops) : 0 });
    }
  });
  return points;
}

/** Makes a route from its legs: when each leg starts and ends, and the points along the way. */
export function routeFromLegs<L extends Leg>(newLegs: NewLeg<L>[], more: RouteFacts<L>): Route<L> {
  let start = 0;
  const legs = newLegs.map((leg) => {
    const t0 = start;
    start += leg.ms;
    // The three new fields are all that a new leg lacks.
    return { ...leg, t0, t1: start, hops: hopsOf(leg.m, leg.E) } as L;
  });
  // Tables need only the times of many routes, so the points wait until somebody draws the route.
  let points: PathPoint[] | null = null;
  return {
    ...more,
    legs,
    get P() {
      points ??= pointsAlong(legs);
      return points;
    },
  };
}

/** Where the message is at time t, between two points of the route. */
export function positionAt(r: Route, t: number): PathPoint {
  const { P } = r;
  if (t <= 0) return P[0];
  if (t >= r.ms) return P[P.length - 1];
  let a = 0;
  let b = P.length - 1;
  while (b - a > 1) {
    const middle = (a + b) >> 1;
    if (P[middle].t <= t) a = middle;
    else b = middle;
  }
  const p = P[a];
  const q = P[b];
  const share = q.t > p.t ? (t - p.t) / (q.t - p.t) : 0;
  const leg = r.legs[q.li];
  const f = p.li === q.li ? p.f + (q.f - p.f) * share : 0;
  let alt = 0;
  if (leg.m === 'hf') alt = bounce(f, leg.hops);
  else if (leg.m === 'sat') alt = p.alt + (q.alt - p.alt) * share;
  return {
    lon: p.lon + wrapLongitude(q.lon - p.lon) * share,
    lat: p.lat + (q.lat - p.lat) * share,
    li: q.li,
    f,
    t,
    alt,
  };
}

/** A route in one straight line without a link: light, or a radio link that physics would allow. */
export function straightRoute(m: 'light' | Medium, a: string, b: string, ms: number): Route {
  const line = smoothLine([pointOf(a), pointOf(b)]);
  const E: LegPath = { a, b, m, pts: line.pts, cum: line.cum, geo: line.km };
  return routeFromLegs([{ from: a, to: b, m, ms, len: line.km, E, rev: false }], { ms, len: line.km });
}
/** The limit: light in a vacuum along the shortest way. */
export const lightRoute = (a: string, b: string): Route =>
  straightRoute('light', a, b, kmBetween(pointOf(a), pointOf(b)) / LIGHT);

/** The medium that carries the message for most of the time. */
export function mainMedium({ legs }: LinkRoute): Medium {
  const time = { mw: 0, hf: 0, fib: 0 };
  for (const leg of legs) time[leg.m] += leg.ms;
  return legs.reduce((main, leg) => (time[leg.m] > time[main] ? leg.m : main), legs[0].m);
}

/** A single link as a route. */
export const linkRoute = (E: Link): LinkRoute => routeFromLegs([legOver(E, E.a, E.b)], { ms: E.ms, len: E.len });

const ofPair = <T>(table: Record<string, T>, a: string, b: string): T | undefined =>
  table[`${a}-${b}`] ?? table[`${b}-${a}`];
export const noteOf = (a: string, b: string): Note | undefined => ofPair(DATA.notes, a, b);
/** The time of a pair on an ordinary network, there and back. */
export const ordinaryTime = (a: string, b: string): OrdinaryTime | undefined => ofPair(DATA.net, a, b);

// ---------- the network is built once, when the page starts

/** Zenlayer sells its own lines between data centers. All other tables show the ordinary internet or a cloud. */
const PRIVATE_BACKBONE = 'zenp';

/** A cable with a time from an ordinary network, drawn along the route that we would have calculated. */
function addOrdinaryLink(a: string, b: string, ms: number, src: string, calculated: LinkRoute): void {
  const pts = calculated.P.map((p): Point => [p.lon, p.lat]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + kmBetween(pts[i - 1], pts[i]));
  const geo = calculated.legs.reduce((sum, l) => sum + l.E.geo, 0);
  const atSea = calculated.legs.reduce((sum, l) => sum + l.E.geo * (l.E.sea ?? 0), 0);
  const factor = geo / cum[cum.length - 1];
  const op =
    src === PRIVATE_BACKBONE
      ? 'Measured on Zenlayer’s private backbone'
      : 'Measured on an ordinary network. A private line may be faster.';
  const path = { pts, cum: cum.map((v) => v * factor), km: geo };
  addLink({ id: '', m: 'fib', a, b, ms, ord: 1, sea: atSea / geo, op }, path, src);
}

/**
 * Where an ordinary network is measured faster than our calculation or our own sum, the measured time replaces it.
 * If an end of the measurement is far from its city, the time replaces nothing.
 */
function addFasterOrdinaryTimes(): void {
  const faster = Object.entries(DATA.net).flatMap(([pair, [thereAndBack, src, farEnd]]) => {
    const [a, b] = pair.split('-');
    const ms = thereAndBack / 2;
    const ours = route(a, b, 'both');
    return !farEnd && (ours.est || ours.sum) && ours.ms > ms ? [{ a, b, ms, src, ours }] : [];
  });
  // First all comparisons, then all new links, so that no new link changes a comparison.
  for (const { a, b, ms, src, ours } of faster) addOrdinaryLink(a, b, ms, src, ours);
}

/** A calculated cable steps aside when the same two places have a published or measured time. */
function dropReplacedCables(): void {
  for (const id in linksFrom) {
    const known = new Set(linksFrom[id].filter(([, e]) => e.m === 'fib' && !e.est && !e.hy).map(([to]) => to));
    linksFrom[id] = linksFrom[id].filter(([to, e]) => !(e.est && e.m === 'fib' && known.has(to)));
  }
  const used = new Set(Object.values(linksFrom).flatMap((list) => list.map(([, link]) => link)));
  for (const link of allLinks) link.off = !used.has(link);
}

/** Links without a name in links.json get one from their ends and their medium. */
function nameLinks(): void {
  const count: Record<string, number> = {};
  for (const link of allLinks) {
    const name = `${link.a}-${link.b}-${link.hy ? 'hy' : link.m}`;
    count[name] = (count[name] ?? 0) + 1;
    link.key = link.id || (count[name] > 1 ? name + count[name] : name);
  }
}

for (const e of DATA.edges) addLink(e);
addFasterOrdinaryTimes();
dropReplacedCables();
trees.clear();
nameLinks();

/** The links that a route may use. */
export const usedLinks = allLinks.filter((link) => !link.off);
