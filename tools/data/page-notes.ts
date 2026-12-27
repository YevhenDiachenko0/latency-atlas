// Finds the numbered notes that the page uses. An element with data-f="race-total link:chi-nyc-mw" shows the sources of these two entries.
import fs from 'node:fs';
import path from 'node:path';
import type { Research } from './research.ts';

const SRC = path.join(import.meta.dirname, '..', '..', 'src');
const NOTES = /data-f="([a-z0-9: -]+)"/g;
/** A string of lowercase words, as in a table of the page: 'mw-radio-rate mw-anova-dc'. */
const PLAIN_STRING = /['"`]([a-z0-9-]+(?: [a-z0-9-]+)*)['"`]/g;

/**
 * The names of all notes in the HTML and in the program, in the order in which they stand there.
 * A table of the program can name notes in plain strings. They count if at least one word is a known note with a hyphen,
 * because a single word such as race also has other uses.
 */
export function pageNotes({ facts, extraFacts }: Research): Set<string> {
  const isNote = (name: string) => facts.has(name) || extraFacts.has(name);
  const program = fs
    .readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .sort();
  const pages = ['index.html', 'deck.html'];
  const texts = [...pages, ...program].map((file) => fs.readFileSync(path.join(SRC, file), 'utf8'));

  const inElements = texts.flatMap((text) => [...text.matchAll(NOTES)].map(([, names]) => names.split(' ')));
  const inTables = texts
    .slice(pages.length)
    .flatMap((text) => [...text.matchAll(PLAIN_STRING)].map(([, words]) => words.split(' ')))
    .filter((words) => words.some((word) => word.includes('-') && isNote(word)));
  return new Set([...inElements, ...inTables].flat());
}
