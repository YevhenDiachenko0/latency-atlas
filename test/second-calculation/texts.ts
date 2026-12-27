// The texts of the page, read from its files as a visitor reads them: without tags and with single spaces.
import fs from 'node:fs';
import path from 'node:path';
import { facts } from './data.ts';

const root = path.join(import.meta.dirname, '../..');
const read = (file: string): string => fs.readFileSync(path.join(root, file), 'utf8');

/** All files with program code in a folder below src/, one after the other. */
function codeIn(folder: string): string {
  const files = fs.readdirSync(path.join(root, 'src', folder), { recursive: true, encoding: 'utf8' });
  const code = files.filter((file) => file.endsWith('.ts')).sort();
  return code.map((file) => read(path.join('src', folder, file))).join('\n');
}

const SIGNS: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};
const INSIDE_A_SENTENCE = /<\/?(?:sup|a|b|i|em|span)\b[^>]*>/g;
const TAG = /<[/!]?[a-z][^<>]*>/gi;

/** A text without its tags. {sea}, {n} and so on stand for numbers that the page fills in. */
export function plain(html: string): string {
  return html
    .replace(/<span class="fit" data-v="(\w+)"><\/span>/g, '{$1}')
    .replace(INSIDE_A_SENTENCE, '')
    .replace(TAG, ' ')
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (sign) => SIGNS[sign])
    .replace(/\s+/g, ' ');
}

/** Both pages as they are, their text, and the text of the section Method and all that follows. */
export const html = ['index', 'deck'].map((name) => read(`src/${name}.html`)).join('\n');
export const page = plain(html.replace(/<svg.*?<\/svg>/gs, ' '));
const METHOD = 'id="how">';
export const method = plain(html.slice(html.indexOf(METHOD) + METHOD.length));

/** The code that writes texts into the page, and what a visitor can read of it. */
export const code = ['ui', 'deck', 'text'].map(codeIn).join('\n');
export const written = plain(code);

/** The guide for developers. It has the limits of the rules that the page describes in words. */
export const guide = read('DEVELOPMENT.md');

/** The text of a numbered note. Empty if there is no such note, and then its sentence counts as lost. */
export const note = (key: string): string => (facts.fact[key]?.[0] ?? '').replace(/\s+/g, ' ');
