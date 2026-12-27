// Compares two versions of a generated file, entry by entry.
import type { Facts } from '../../src/types.ts';

/** The names of all entries that are new, gone or different. */
function changedNames(before: Map<string, string>, after: Map<string, string>): string[] {
  const names = new Set([...before.keys(), ...after.keys()]);
  return [...names].filter((name) => before.get(name) !== after.get(name));
}

const written = (table: Record<string, unknown>): Map<string, string> =>
  new Map(Object.entries(table).map(([name, entry]) => [name, JSON.stringify(entry)]));

export const changedEntries = (before: Record<string, unknown>, after: Record<string, unknown>): string[] =>
  changedNames(written(before), written(after));

/**
 * The entries of facts.json with the addresses of their sources in place of the numbers.
 * One new source moves the numbers of all sources after it, and that is no change of the other entries.
 */
function factEntries({ src, links, fact, air, city }: Facts): Map<string, string> {
  const pages = (numbers: number[]) => numbers.map((n) => src[n][1]);
  const entries = new Map<string, string>();
  const add = (name: string, ...entry: unknown[]) => entries.set(name, JSON.stringify(entry));
  for (const [id, { s, t, b, c, ...rest }] of Object.entries(links)) {
    const checks = c?.map(([ms, words, source]) => [ms, words, pages([source])]);
    add(`link ${id}`, rest, pages(s), t && { ...t, s: pages(t.s) }, b && { ...b, s: pages(b.s) }, checks);
  }
  for (const [name, [text, numbers]] of Object.entries(fact)) add(`note ${name}`, text, pages(numbers));
  for (const [rows, numbers] of Object.entries(air)) add(`radio row ${rows}`, pages(numbers));
  for (const [id, subjects] of Object.entries(city)) {
    const list = subjects.map(([subject, numbers]) => [subject, pages(numbers)]);
    add(`city ${id}`, list);
  }
  for (const source of src) add(`source ${source[1]}`, source);
  return entries;
}

export const changedFacts = (before: Facts, after: Facts): string[] =>
  changedNames(factEntries(before), factEntries(after));
