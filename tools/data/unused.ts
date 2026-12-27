// Finds sources in src/data/sources.ts that nothing on the page uses.
import { notes } from '../../src/data/notes.ts';
import { ordinaryTimes } from '../../src/data/ordinary.ts';
import { sources } from '../../src/data/sources.ts';

/** The page needs these sources in two places: times of ordinary networks, and remarks about a pair of cities. */
export function unusedSources(): string[] {
  const used = new Set([...Object.values(ordinaryTimes), ...Object.values(notes)].flatMap(([, source]) => source));
  return Object.keys(sources).filter((name) => !used.has(name));
}
