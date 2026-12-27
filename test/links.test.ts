// Checks every link of the map: its time, its label, its evidence and its sources.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { setFacts } from '../src/data/facts.ts';
import { DATA } from '../src/data/index.ts';
import { GLASS, kmBetween, LIGHT } from '../src/model/geometry.ts';
import { allLinks, pointOf, usedLinks } from '../src/model/routes.ts';
import { proofLabel } from '../src/text/links.ts';
import { sourceByName } from '../src/text/sources.ts';
import type { Facts, Link } from '../src/types.ts';
import { expectNone } from '../tools/expect.ts';

// JSON has no types of its own. tools/ writes this file in the shape of Facts.
const facts = JSON.parse(readFileSync(path.join(import.meta.dirname, '../src/data/facts.json'), 'utf8')) as Facts;
setFacts(facts);

const IN_RESEARCH = 'Change it in research/ and run the tools again, as DEVELOPMENT.md explains.';
/** Times in facts.json are rounded. */
const ROUNDING = 0.006;
const LONGEST_QUOTE = 15;

const say = (ms: number): string => `${ms.toFixed(3)} ms`;
const distance = (link: Link): number => kmBetween(pointOf(link.a), pointOf(link.b));
const isPlainCable = (link: Link): boolean => link.m === 'fib' && !link.hy;
const list = (value: string | string[] | undefined): string[] => (value === undefined ? [] : [value].flat());

/** A link without a record is a mistake that the first test finds. All others leave it out. */
const withRecord = usedLinks.flatMap((link) => {
  const record = facts.links[link.key];
  return record ? [{ link, record }] : [];
});

// ---------- sources and evidence

test('every link has a record in facts.json', () => {
  const missing = usedLinks.filter((link) => !facts.links[link.key]);
  expectNone(
    missing.map((link) => `${link.key}, ${say(link.ms)}`),
    `Add its path and its sources. ${IN_RESEARCH}`,
  );
});

test('every link has a source for its path or its time', () => {
  const bare = withRecord.filter(({ record }) => !record.s.length && !record.t?.s.length);
  expectNone(
    bare.map(({ link }) => link.key),
    `Find a source that says where the link runs or how long it takes. ${IN_RESEARCH}`,
  );
});

test('every link shows the time that stands in its record', () => {
  const wrong = withRecord.flatMap(({ link, record }) => {
    const time = record.t;
    if (link.est || (time && Math.abs(time.ms - link.ms) <= ROUNDING)) return [];
    return [`${link.key}: the page says ${say(link.ms)}, the record ${time ? say(time.ms) : 'has no time'}`];
  });
  expectNone(
    wrong,
    `The time in src/data/links.json and the evidence in src/data/facts.json must agree. ${IN_RESEARCH}`,
  );
});

test('every link has the label that fits its evidence', () => {
  /** The label on the page for each kind of evidence. */
  const LABELS: Record<string, string> = {
    published: 'Published',
    limit: 'Upper limit',
    quoted: 'Rough figure',
    measured: 'Ordinary network',
    calculated: 'Calculated',
  };
  const wrong = withRecord.flatMap(({ link, record }) => {
    const kind = record.t?.k ?? 'calculated';
    const label = proofLabel(link);
    return LABELS[kind] === label ? [] : [`${link.key}: labeled “${label}”, but the evidence is of the kind “${kind}”`];
  });
  expectNone(
    wrong,
    `The label must say how the source knows the time. A claim of an operator is not a measurement. ${IN_RESEARCH}`,
  );
});

test('every number of a source leads to a title and an address', () => {
  const wrong: string[] = [];
  const check = (where: string, numbers: number[] = []): void => {
    for (const number of numbers) {
      const [title, address] = facts.src[number] ?? [];
      if (!title || !/^https?:\/\/[^\s/]+\.[^\s]+$/.test(address ?? ''))
        wrong.push(`${where}: source ${number} is “${title}”, ${address}`);
    }
  };
  for (const [key, record] of Object.entries(facts.links)) {
    const others = record.c?.map(([, , source]) => source);
    for (const numbers of [record.s, record.t?.s, record.b?.s, others]) check(`link ${key}`, numbers);
  }
  for (const [key, [, numbers]] of Object.entries(facts.fact)) check(`note ${key}`, numbers);
  for (const [key, numbers] of Object.entries(facts.air)) check(`radio link ${key}`, numbers);
  for (const [key, entries] of Object.entries(facts.city))
    for (const [, numbers] of entries) check(`city ${key}`, numbers);
  expectNone(wrong, `Give the source a title and its full address. ${IN_RESEARCH}`);
});

test('every source has a date, or a year in its title', () => {
  const undated = facts.src.filter(([title, , date]) => !date && !/\b(19|20)\d\d\b/.test(title));
  expectNone(
    undated.map(([title]) => title),
    'Write the month in which you read the page into its name in research/names.json, such as "read December 2026".',
  );
});

test(`no quote from a source is longer than ${LONGEST_QUOTE} words`, () => {
  const long = Object.entries(facts.links).flatMap(([key, { t }]) => {
    const words = t?.p.trim().split(/\s+/).length ?? 0;
    return words > LONGEST_QUOTE ? [`link ${key}: ${words} words, “${t?.p}”`] : [];
  });
  expectNone(long, `Keep only the words around the figure. ${IN_RESEARCH}`);
});

test('every short name of a source is known, and every known one is used', () => {
  const used = new Map<string, string>();
  for (const link of allLinks) for (const name of list(link.src)) used.set(name, `link ${link.key}`);
  for (const [pair, [, name]] of Object.entries(DATA.net)) used.set(name, `ordinary network ${pair}`);
  for (const [pair, [, names]] of Object.entries(DATA.notes))
    for (const name of list(names)) used.set(name, `note ${pair}`);
  const unknown = [...used]
    .filter(([name]) => !sourceByName(name))
    .map(([name, where]) => `${where}: no source “${name}”`);
  const unused = Object.keys(DATA.src).filter((name) => !used.has(name));
  expectNone(
    [...unknown, ...unused.map((name) => `src/data/sources.ts: nothing uses “${name}”`)],
    'Add the missing sources to src/data/sources.ts and take out those that nothing uses.',
  );
});

// ---------- limits set by physics

test('no link is faster than light', () => {
  const fastest = (link: Link): number => Math.min(link.ms, link.back);
  const tooFast = allLinks.filter((link) => fastest(link) < distance(link) / LIGHT);
  expectNone(
    tooFast.map((link) => `${link.key}: ${say(fastest(link))}, but light needs ${say(distance(link) / LIGHT)}`),
    `The time or a place is wrong. Perhaps the time is less than half of the time there and back. ${IN_RESEARCH}`,
  );
});

test('no cable is faster than light in glass', () => {
  const tooFast = allLinks.filter((link) => isPlainCable(link) && link.ms < distance(link) / GLASS);
  expectNone(
    tooFast.map((link) => `${link.key}: ${say(link.ms)}, but a straight fiber needs ${say(distance(link) / GLASS)}`),
    `A part of this link is probably radio, or the time is wrong. ${IN_RESEARCH}`,
  );
});

test('no cable is drawn longer than its time allows', () => {
  const tooLong = allLinks.filter((link) => isPlainCable(link) && !link.est && link.ms < link.geo / GLASS);
  expectNone(
    tooLong.map(
      (link) =>
        `${link.key}: ${say(link.ms)}, but light needs ${say(link.geo / GLASS)} for the ${Math.round(link.geo)} km that the map draws`,
    ),
    `Draw a shorter path with the fields via or stops of the link, or correct its time. ${IN_RESEARCH}`,
  );
});

test('no measurement on an ordinary network is faster than light in glass', () => {
  const tooFast = Object.entries(DATA.net).flatMap(([pair, [thereAndBack, source]]) => {
    const [a, b] = pair.split('-');
    const light = (kmBetween(pointOf(a), pointOf(b)) / GLASS) * 2;
    return thereAndBack < light
      ? [`${pair}: ${source} measured ${say(thereAndBack)} there and back, but a straight fiber needs ${say(light)}`]
      : [];
  });
  expectNone(
    tooFast,
    'The times in src/data/ordinary.ts are for there and back. Check that this one is not one way, and where its ends are.',
  );
});
