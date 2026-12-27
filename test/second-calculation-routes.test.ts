// The fastest routes, and the sentences of the section Method against what the page does.
// second-calculation.test.ts explains why the page is calculated twice.
import test from 'node:test';
import { allLinks, route as pageRoute } from '../src/model/routes.ts';
import { timeEvidence } from '../src/text/links.ts';
import type { TimeFact } from '../src/types.ts';
import { cityIds, detour, facts, nameOf, ordinary, pairName, pointOf } from './second-calculation/data.ts';
import { confirmedCables, ratio } from './second-calculation/detours.ts';
import { distance, LIGHT } from './second-calculation/earth.ts';
import {
  bothWays,
  type Connection,
  connections,
  routeOf,
  routes,
  WEATHERS,
  wordBefore,
} from './second-calculation/network.ts';
import { Part } from './second-calculation/part.ts';
import { code, guide, method, page } from './second-calculation/texts.ts';

const orderedPairs = cityIds.flatMap((a) => cityIds.filter((b) => b !== a).map((b) => `${a}-${b}`));

test('the fastest route for every ordered pair of cities in four kinds of weather', (t) => {
  const times = new Part();
  const words = new Part();
  for (const weather of WEATHERS) {
    for (const pair of orderedPairs) {
      const [a, b] = pair.split('-');
      const ours = routeOf(pair, weather);
      const shown = pageRoute(a, b, weather);
      times.compare(`${pairName(pair)}, ${weather}`, ours.ms, shown.ms, 0.01);
      let word = shown.lim ? 'under' : '';
      if (shown.est || shown.sum) word = 'about';
      words.check(
        `“about” or “under” in front of the time, ${pairName(pair)}, ${weather}`,
        word === wordBefore(ours),
        word,
      );
    }
  }
  const lost = WEATHERS.flatMap((weather) => orderedPairs.filter((pair) => !routes(weather).has(pair)));
  times.none('all cities are connected in every weather', lost.map(pairName));
  const tooFast = orderedPairs.filter((pair) => {
    const [a, b] = pair.split('-');
    const light = distance(pointOf(a), pointOf(b)) / LIGHT;
    return WEATHERS.some((weather) => routeOf(pair, weather).ms < light);
  });
  times.none('no route is faster than light', tooFast.map(pairName));
  const better = [
    ['clear', 'rain'] as const,
    ['clear', 'storm'] as const,
    ['rain', 'both'] as const,
    ['storm', 'both'] as const,
  ];
  const odd = better.flatMap(([good, bad]) =>
    orderedPairs.filter((pair) => routeOf(pair, bad).ms < routeOf(pair, good).ms - 1e-9),
  );
  times.none('no route gets faster in worse weather', odd.map(pairName));
  times.finish(t);
  words.finish(t);
});

// ---------- the section Method

const name = ({ a, b }: { a: string; b: string }): string => `${nameOf(a)} to ${nameOf(b)}`;
const evidence = ({ id }: Connection): TimeFact | undefined => facts.links[id]?.t;
const calculated = connections.filter((c) => c.calculated);
const says = (pattern: RegExp): boolean => pattern.test(method);
/** All numbers in a quote. 8,63 and 8.63 are the same. */
const numbersIn = (text: string): number[] =>
  (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((shown) => Number(shown.replace(',', '.')));
/** A published length or delay of the sea cable takes the place of the drawn path. */
const hasPublishedLength = ({ data }: Connection): boolean => data.cab !== undefined || data.cabms !== undefined;

test('every time agrees with its evidence and its label', (t) => {
  const part = new Part();
  part.none('every link has evidence', connections.filter(({ id }) => !facts.links[id]).map(name));

  // We show half of a time there and back. The other quotes are words, sums, or measurements without a quote.
  const quotes = connections.flatMap((c) => {
    const time = evidence(c);
    const others = facts.links[c.id]?.c ?? [];
    return [...(time ? [[time.ms, time.p] as const] : []), ...others.map(([ms, words]) => [ms, words] as const)];
  });
  const halves = quotes.filter(([ms, words]) =>
    numbersIn(words ?? '').some((n) => [1, 2, 1000, 2000].some((factor) => Math.abs(n / factor - ms) <= 0.051)),
  );
  const share = halves.length / quotes.length;
  part.check('most quoted figures are the time shown or twice that', share > 0.8, `only ${Math.round(100 * share)}%`);

  const other = connections.filter((c) => !c.calculated && Math.abs((evidence(c)?.ms ?? 0) - c.ms) > 0.006);
  part.none(
    'the time of a link is the time in its evidence',
    other.map((c) => `${name(c)}, ${c.ms} shown`),
  );
  const kind = ({ data, calculated }: Connection): string | undefined => {
    if (calculated) return undefined;
    if (data.ord) return 'measured';
    if (data.qt) return 'quoted';
    return data.lim ? 'limit' : 'published';
  };
  part.none(
    'the label says of what kind the evidence is',
    connections.filter((c) => kind(c) !== evidence(c)?.k).map(name),
  );

  // Some measured times come from the private network of a carrier, so no text may call all of them public.
  const isPrivate = (c: Connection) =>
    (evidence(c)?.s ?? []).some((source) => /private (?:backbone|network)/i.test(facts.src[source][0]));
  const privateTimes = connections.filter((c) => c.data.ord && isPrivate(c));
  const saysPublic = (text = '') => text.includes('public network') && !text.includes('private network');
  const wrongTexts = [
    says(/Measured [^.]*public network/) && 'the section Method',
    /[Mm]easured on an? (?:ordinary )?public network/.test(code) && 'a text in src/ui or src/text',
    page.includes('measured on a public network') && 'index.html',
    privateTimes.some(({ data }) => saysPublic(data.op)) && 'links.json',
  ];
  part.none(
    'no text calls all measured networks public',
    privateTimes.length ? wrongTexts.filter((where) => typeof where === 'string') : [],
  );
  const published = connections.filter((c) => !c.calculated && !c.data.ord);
  part.none(
    'no published time says that it was measured on a public network',
    published.filter(({ data }) => data.op?.includes('ordinary public network')).map(name),
  );
  part.finish(t);
});

test('calculated times: the sums, the lengths and the detours', (t) => {
  const part = new Part();
  const pageLinks = new Map(allLinks.map((link) => [link.id, link]));
  for (const c of calculated) {
    const link = pageLinks.get(c.id);
    const [ours, shown] = workedOut(link ? timeEvidence(link) : '');
    // Whole kilometers are printed, which may cost 8 µs.
    part.compare(`the sum on the card of ${name(c)}, ms`, ours, shown, 0.005 * shown + 0.008);
  }

  const cables = calculated.filter((c) => c.medium === 'fib');
  const unused = cables.filter((c) => {
    const share = (facts.links[c.id]?.km ?? 0) / c.length;
    // Other lengths belong to cables that go on much farther.
    return !hasPublishedLength(c) && share > 0.7 && share < 1.4;
  });
  part.none(
    'a published length is used where there is one',
    unused.map((c) => `${name(c)}, ${facts.links[c.id]?.km} km published, ${Math.round(c.length)} km used`),
  );
  const unproved = calculated.filter(({ id, data }) => {
    const proof = facts.links[id];
    const inWords = numbersIn((proof?.l ?? '').replace(/(?<=\d),(?=\d{3})/g, ''));
    return data.cab !== undefined && data.cab !== proof?.km && !inWords.includes(data.cab);
  });
  part.none(
    'the published length stands in the evidence',
    unproved.map((c) => `${name(c)}, ${c.data.cab} km`),
  );
  const sentence = method.split(/\.(?!\d)/).find((words) => /length .*of a (?:sea )?cable/.test(words)) ?? '';
  const withDelay = calculated.filter(({ data }) => data.cabms !== undefined);
  part.none(
    'the text says that a published delay of a sea cable is used too',
    /\b(?:delay|time)\b/.test(sentence) ? [] : withDelay.map(name),
  );

  const otherTowers = calculated.filter((c) => c.medium === 'mw' && Math.abs(c.length / c.drawn - 1.03) > 1e-6);
  part.check('tower lines get 3% over the straight path', says(/For towers we add 3%/));
  part.none(
    'tower lines with another detour are in the text',
    otherTowers.filter(({ data }) => !method.includes(percentOver(data.k ?? 1))).map(name),
  );
  const late = confirmedCables.filter((cable) => ratio(cable, detour.sea, detour.land) > 1.5).length;
  part.check('a few known times are more than half longer than calculated', late > 0 && late < 10, `${late} are`);
  // The dashed lines: how much longer the page draws a link that exists only in theory.
  const theory = [...code.matchAll(/\* (\w+(?:\.\w+)*)\)? \/ AIR\b/g)].map(([, factor]) => detourIn(factor));
  part.compare('two detours of the dashed lines in the code', 2, theory.length, 0);
  const missing = theory.map(percentOver).filter((percent) => !method.includes(` ${percent} for `));
  part.none('the detours of the dashed lines are in the text', missing);
  part.finish(t);
});

/** A factor such as 1.044 as the text says it: '4.4%'. */
const percentOver = (factor: number): string => `${(100 * factor - 100).toFixed(1)}%`;

/** A number in the code, or the number that a constant with this name has. */
function detourIn(factor: string): number {
  if (/^\d/.test(factor)) return Number(factor);
  return Number(new RegExp(`\\b${factor.split('.').pop()}(?: = |: )([\\d.]+)`).exec(code)?.[1]);
}

/**
 * '(100 km at sea × 1.15 + 50 km on land × 1.51) ÷ 204.2 km per ms = 0.934 ms.':
 * what the left side gives, and the time that is printed on the right.
 */
function workedOut(text: string): [ours: number, shown: number] {
  const sum = text.split(': ').pop() ?? '';
  const [left, right = ''] = sum.replaceAll(',', '').split('=');
  const [length, speed = ''] = left.split('÷');
  const product = (term: string) => numbersIn(term).reduce((result, n) => result * n, 1);
  const km = length.split('+').reduce((total, term) => total + product(term), 0);
  const [, shown, unit] = /([\d.]+) (µs|ms)/.exec(right) ?? [];
  return [km / numbersIn(speed)[0], Number(shown) / (unit === 'µs' ? 1000 : 1)];
}

/** The time of the ordinary network is rounded to whole milliseconds, too coarse for a cable of 98 km. */
const TOO_COARSE = 'Guangzhou to Shenzhen';

test('which time counts when sources disagree', (t) => {
  const part = new Part();
  const near = ordinary.filter(({ farEnd }) => !farEnd);
  // Here ordinary networks are more than 1% faster than the page.
  const slower = near.filter(({ a, b, oneWay }) => routeOf(`${a}-${b}`, 'both').ms > oneWay * 1.01);
  const isChain = ({ a, b }: { a: string; b: string }) => routeOf(`${a}-${b}`, 'both').hops.length > 1;
  const text = 'an ordinary network that is more than 1% faster is shown';
  part.none(`${text} instead of a link`, slower.filter((pair) => !isChain(pair)).map(name));
  part.none(`${text} instead of a chain of links`, slower.filter(isChain).map(name));

  const isLate = (c: Connection) => ratio(c, c.data.k ?? detour.sea, c.data.k ?? detour.land) > 1.5;
  const lateNetworks = confirmedCables.filter((c) => c.data.ord && isLate(c));
  part.none('a network that needs more than one and a half times our sum is not shown', lateNetworks.map(name));

  const ignored = calculated.filter(
    (c) =>
      c.medium === 'fib' &&
      !hasPublishedLength(c) &&
      near.some(({ a, b, oneWay }) => bothWays(a, b) === bothWays(c.a, c.b) && oneWay <= 1.5 * c.ms),
  );
  part.none(
    'a network below that limit is shown, unless the length of the cable is published',
    ignored.map(name).filter((pair) => pair !== TOO_COARSE),
  );
  part.finish(t);
});

test('the rules for routes over several links', (t) => {
  const part = new Part();
  for (const limit of ['6%', '15%', '10%']) {
    const pattern = new RegExp(`\\b${limit}`);
    part.check(`the limit of ${limit} is in the text or in DEVELOPMENT.md`, says(pattern) || pattern.test(guide));
  }
  const { share, example } = mostSurprisingPass();
  const isSlight = !says(/slightly earlier/) || share <= 0.1;
  part.check('if the text says that a route can pass a city slightly earlier, it is at most 10%', isSlight, example);
  part.finish(t);
});

/**
 * A route can pass a city earlier than the card of that city says, because a known time for the whole trip replaces the
 * chain of links to that city. This finds the largest case: how much longer the card says, as a share.
 */
function mostSurprisingPass(): { share: number; example: string } {
  let share = 0;
  let example = '';
  for (const weather of WEATHERS) {
    for (const [pair, { hops }] of routes(weather)) {
      const start = pair.split('-')[0];
      let ms = 0;
      for (const hop of hops.slice(0, -1)) {
        ms += hop.ms;
        const card = routes(weather).get(`${start}-${hop.to}`)?.ms ?? 0;
        if (card / ms - 1 <= share) continue;
        share = card / ms - 1;
        example = `from ${nameOf(start)} ${nameOf(hop.to)} is passed after ${ms} ms, its card says ${card} ms`;
      }
    }
  }
  return { share, example };
}
