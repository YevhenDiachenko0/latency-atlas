// Works out the fastest route for every ordered pair of cities in every kind of weather, and checks what must be true for all of them.
import test from 'node:test';
import { DATA } from '../src/data/index.ts';
import { kmBetween, LIGHT } from '../src/model/geometry.ts';
import { city, isChosen, kindsBetween, pointOf, route, WEATHERS, weatherWithOnly } from '../src/model/routes.ts';
import { sees, turnOf, wayHome } from '../src/model/tour.ts';
import type { LinkLeg, Point, WeatherId } from '../src/types.ts';
import { expectNone } from '../tools/expect.ts';

/** What the checks need from a route. The points for drawing are left out, because they would fill the memory. */
interface Trip {
  ms: number;
  legs: LinkLeg[];
}
type Pair = `${string}-${string}`;

const ROUNDING = 1e-6;
const cities = Object.keys(city);
const pairs = cities.flatMap((from) => cities.filter((to) => to !== from).map((to) => [from, to] as const));
// The keys of a Record<WeatherId, …> are weathers.
const weathers = Object.keys(WEATHERS) as WeatherId[];

/** Each route is worked out once. All checks below only look times up. */
const trips = Object.fromEntries(
  weathers.map((weather) => {
    const known = new Map<Pair, Trip>();
    for (const [from, to] of pairs) {
      const { ms, legs } = route(from, to, weather);
      known.set(`${from}-${to}`, { ms, legs });
    }
    return [weather, known];
  }),
) as Record<WeatherId, Map<Pair, Trip>>; // fromEntries forgets the names of the keys

function trip(from: string, to: string, weather: WeatherId): Trip {
  const found = trips[weather].get(`${from}-${to}`);
  if (!found) throw new Error(`No trip from ${from} to ${to}`);
  return found;
}

const say = (ms: number): string => `${ms.toFixed(2)} ms`;
const inWeather = (id: WeatherId): string => `in the weather “${WEATHERS[id].n}”`;
const sayLegs = (legs: LinkLeg[]): string => legs.map((leg) => `${leg.E.key} ${say(leg.ms)}`).join(' + ');
const sum = (legs: LinkLeg[]): number => legs.reduce((total, leg) => total + leg.ms, 0);

/**
 * A known time for a whole trip replaces our chain of links if it's at most 6% longer or if more than 15% of the chain is calculated (see model/routes.ts).
 * So a chain that is faster than the route we show is a mistake, unless one of the two is true.
 */
function shouldReplace(chain: LinkLeg[], shown: number): boolean {
  const ms = sum(chain);
  const calculated = sum(chain.filter((leg) => leg.E.est));
  return shown > ms * 1.06 && calculated <= ms * 0.15;
}

test('every city reaches every other city, leg by leg without a gap', () => {
  const broken: string[] = [];
  for (const weather of weathers) {
    for (const [from, to] of pairs) {
      const { legs, ms } = trip(from, to, weather);
      const stops = [from, ...legs.map((leg) => leg.to)];
      const joined = legs.every((leg, i) => leg.from === stops[i]) && stops[stops.length - 1] === to;
      if (!joined || Math.abs(sum(legs) - ms) > ROUNDING)
        broken.push(`${from} to ${to} ${inWeather(weather)}: ${say(ms)}, but its legs are ${sayLegs(legs)}`);
    }
  }
  expectNone(broken, 'The search in src/model/routes.ts puts the legs together wrongly. Look at route() there.');
});

test('no route is faster than light', () => {
  const tooFast: string[] = [];
  for (const [from, to] of pairs) {
    const light = kmBetween(pointOf(from), pointOf(to)) / LIGHT;
    // One kind of weather is enough to name the pair.
    const weather = weathers.find((id) => trip(from, to, id).ms < light - ROUNDING);
    if (!weather) continue;
    const { ms, legs } = trip(from, to, weather);
    tooFast.push(`${from} to ${to}: ${say(ms)} by ${sayLegs(legs)}, but light needs ${say(light)}`);
  }
  expectNone(tooFast, 'A link on this route has a wrong time or a wrong place. test/links.test.ts names it.');
});

test('bad weather never makes a route faster', () => {
  const worse: [better: WeatherId, worse: WeatherId][] = [
    ['clear', 'rain'],
    ['clear', 'storm'],
    ['rain', 'both'],
    ['storm', 'both'],
  ];
  const wrong: string[] = [];
  for (const [from, to] of pairs) {
    for (const [good, bad] of worse) {
      const before = trip(from, to, good);
      const after = trip(from, to, bad);
      if (after.ms < before.ms - ROUNDING)
        wrong.push(
          `${from} to ${to}: ${say(before.ms)} ${inWeather(good)}, but ${say(after.ms)} ${inWeather(bad)} by ${sayLegs(after.legs)}`,
        );
    }
  }
  expectNone(wrong, 'A slower known time has replaced a faster chain. Look at directInstead() in src/model/routes.ts.');
});

test('one kind of link alone carries the message with nothing but itself and cable', () => {
  const wrong: string[] = [];
  for (const [from, to] of pairs) {
    const kinds = kindsBetween(from, to);
    const hasRadio = trip(from, to, 'clear').legs.some(({ E }) => !isChosen(E, 'fib'));
    if (hasRadio !== kinds.includes('fib'))
      wrong.push(`${from} to ${to}: the choice shows ${kinds.join(', ') || 'nothing'}`);
    for (const kind of kinds) {
      for (const weather of weathers) {
        const { legs } = trip(from, to, weatherWithOnly(kind, weather));
        const others = legs.filter(({ E }) => !isChosen(E, kind) && !isChosen(E, 'fib'));
        if (others.length) wrong.push(`${from} to ${to}, only ${kind}, ${inWeather(weather)}: ${sayLegs(others)}`);
      }
    }
  }
  expectNone(wrong, 'Look at kindsBetween() and weatherWithOnly() in src/model/routes.ts.');
});

test('no cable route is slower than an ordinary network between the same cities', () => {
  const slow: string[] = [];
  for (const [pair, [thereAndBack, source, farEnd]] of Object.entries(DATA.net)) {
    const [from, to] = pair.split('-');
    const { ms, legs } = trip(from, to, 'both');
    // An end that is far from its city says nothing about our route.
    if (farEnd || ms * 2 <= thereAndBack * 1.02) continue;
    slow.push(
      `${pair}: ${say(ms * 2)} there and back by ${sayLegs(legs)}, but ${source} measured ${say(thereAndBack)}`,
    );
  }
  expectNone(
    slow,
    'Show the time of the network for this link, or say in src/data/ordinary.ts which end of the measurement is far from its city.',
  );
});

test('no cable route is slower than a detour through a third city', () => {
  const slow: string[] = [];
  for (const [from, to] of pairs) {
    const { ms } = trip(from, to, 'both');
    for (const middle of cities) {
      if (middle === from || middle === to) continue;
      const first = trip(from, middle, 'both');
      const second = trip(middle, to, 'both');
      const detour = first.ms + second.ms;
      if (detour >= ms * 0.93) continue;
      const chain = [...first.legs, ...second.legs];
      if (shouldReplace(chain, ms))
        slow.push(`${from} to ${to}: ${say(ms)}, but ${say(detour)} through ${middle} by ${sayLegs(chain)}`);
    }
  }
  expectNone(slow, 'One of the times is probably wrong. Compare their sources, then correct research/.');
});

test('no route passes a city much earlier than the route to that city arrives', () => {
  const early = new Map<Pair, string>();
  for (const [from, to] of pairs) {
    const { legs } = trip(from, to, 'clear');
    for (let i = 1; i < legs.length; i++) {
      const stop = legs[i].from;
      if (!city[stop] || early.has(`${from}-${stop}`)) continue;
      const chain = legs.slice(0, i);
      const own = trip(from, stop, 'clear').ms;
      if (own > sum(chain) + 1 && shouldReplace(chain, own))
        early.set(
          `${from}-${stop}`,
          `${from} to ${stop}: ${say(own)}, but the route to ${to} is there after ${sayLegs(chain)}`,
        );
    }
  }
  expectNone([...early.values()], 'One of the times is probably wrong. Compare their sources, then correct research/.');
});

test('while news spreads, the globe shows every city with its light on', () => {
  const hidden = weathers.flatMap((weather) =>
    cities.flatMap((from) => {
      const others = cities.filter((to) => to !== from);
      const arrivals = others.map((id) => ({ id, ms: trip(from, id, weather).ms })).sort((p, q) => p.ms - q.ms);
      const home: Point = [city[from].lon, city[from].lat * 0.5];
      const { lon, lat, onward } = turnOf(arrivals, home);
      const views = wayHome([lon, lat], home, onward);
      return others
        .filter((id) => !views.some((view) => sees(view, id)))
        .map((id) => `${city[id].n}, news from ${city[from].n} ${inWeather(weather)}`);
    }),
  );
  expectNone(hidden, 'Change the views in src/model/tour.ts.');
});
