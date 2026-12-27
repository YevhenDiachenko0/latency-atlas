// Collects every text that a visitor can read, with the file it stands in, so that test/texts.test.ts can check them all.
import fs from 'node:fs';
import path from 'node:path';
import type { Facts, LinkData } from '../src/types.ts';

const root = path.join(import.meta.dirname, '..');

export interface PageText {
  /** File and, for the large lists, the entry. */
  where: string;
  /** The text as it stands there, with its tags. */
  html: string;
}

// ---------- the strings of a program

const COMMENT = /\/\/.*|\/\*[\s\S]*?\*\//y;
const QUOTED = /'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"/y;
const REGEX = /\/(?:[^\\/[\n]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/[a-z]*/y;
/** After these a slash starts a regular expression. After anything else it divides. */
const BEFORE_REGEX = /(?:^|[(,=:[!&|?{};+*%~^<>-]|\b(?:return|typeof|case|in|of))\s*$/;

const readable = (text: string): string => text.replace(/\\n/g, ' ').replace(/\\([^u])/g, '$1');

/** All strings in a program. Where a template puts in a value stands a #. */
export function stringsIn(code: string): string[] {
  const strings: string[] = [];
  let at = 0;
  const take = (pattern: RegExp): string | undefined => {
    pattern.lastIndex = at;
    const found = pattern.exec(code)?.[0];
    if (found) at += found.length;
    return found;
  };

  function template(): void {
    let text = '';
    at++;
    while (at < code.length && code[at] !== '`') {
      if (code.startsWith('${', at)) {
        at += 2;
        program('}');
        text += '#';
      } else if (code[at] === '\\') {
        text += code.slice(at, at + 2);
        at += 2;
      } else text += code[at++];
    }
    at++;
    strings.push(readable(text));
  }

  /** Reads until the closing bracket of a value in a template, or until the end. */
  function program(end?: string): void {
    let open = 0;
    while (at < code.length) {
      const sign = code[at];
      if (sign === end && open === 0) {
        at++;
        return;
      }
      if (sign === '`') template();
      else if (sign === "'" || sign === '"') {
        const quoted = take(QUOTED);
        if (quoted) strings.push(readable(quoted.slice(1, -1)));
        else at++;
      } else if (sign === '/') {
        const before = code.slice(Math.max(0, at - 20), at);
        if (!take(COMMENT) && !(BEFORE_REGEX.test(before) && take(REGEX))) at++;
      } else {
        if (sign === '{') open++;
        if (sign === '}') open--;
        at++;
      }
    }
  }
  program();
  return strings;
}

// ---------- from HTML to plain words

const BLOCK =
  /<\/?(?:p|dd|dt|li|h\d|div|button|summary|figcaption|label|th|td|title|meta|section|article|text|tspan)\b[^>]*>/g;
/** Attributes that a visitor sees, or hears from a screen reader. */
const SPOKEN = /\b(?:title|alt|aria-label|placeholder|content)="([^"]*)"/g;

const plain = (html: string): string =>
  html
    .replace(/<sup[^>]*><\/sup>/g, '')
    .replace(/<br>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/'/g, '’')
    .replace(/\s+/g, ' ')
    .trim();

/** The paragraphs of a text without their tags. Single words are left out. */
export function paragraphs(html: string): string[] {
  const spoken = [...html.matchAll(SPOKEN)].map(([, value]) => value);
  const blocks = html.split(BLOCK);
  return [...blocks, ...spoken].map(plain).filter((text) => /[a-z]{2} [a-z]/i.test(text));
}

/** The whole text on one line, also across the borders of paragraphs. */
export const oneLine = (html: string): string => plain(html.replace(BLOCK, ' '));

// ---------- from the files to the texts

const read = (file: string): string => fs.readFileSync(path.join(root, file), 'utf8');
const exists = (file: string): boolean => fs.existsSync(path.join(root, file));

/** All programs below a folder. Files may move into other folders, so nothing depends on their names. */
function filesIn(folder: string): string[] {
  if (!exists(folder)) return [];
  const files = fs.readdirSync(path.join(root, folder), { recursive: true, encoding: 'utf8' });
  return files.filter((file) => file.endsWith('.ts')).map((file) => path.posix.join(folder, ...file.split(path.sep)));
}

/** Three words in a row make a text. Everything shorter is a name, an address or a piece of code. */
const THREE_WORDS = /[a-z]{3,},? [a-z]{2,},? [a-z]/i;
/** Style sheets and the programs for the graphics card also stand in strings. */
const CODE = /^[.#\w\s>:,()-]+\{|\bvoid main\b|\buniform\b/;
const isText = (html: string): boolean => !CODE.test(html) && paragraphs(html).some((text) => THREE_WORDS.test(text));

/** Every program that writes texts into the page or into the extra pages. */
export function programs(): { where: string; code: string }[] {
  const files = [...filesIn('src'), ...filesIn('tools/pages'), ...['tools/pages.ts'].filter(exists)];
  return files.map((where) => ({ where, code: read(where) }));
}

function textsOfPrograms(): PageText[] {
  return programs().flatMap(({ where, code }) =>
    stringsIn(code)
      .filter(isText)
      .map((html) => ({ where, html })),
  );
}

function textsOfFacts(): PageText[] {
  // JSON has no types of its own. tools/ writes this file in the shape of Facts.
  const facts = JSON.parse(read('src/data/facts.json')) as Facts;
  const links = Object.entries(facts.links).flatMap(([key, { n, r, l, t, b, c }]) => {
    const others = c?.map(([, words]) => words) ?? [];
    const texts = [n, r, l, t?.n, t?.x, t?.e, b?.x, b?.o, ...others];
    return texts.map((html) => ({ where: `src/data/facts.json, link ${key}`, html: html ?? '' }));
  });
  const notes = Object.entries(facts.fact).map(([key, [html]]) => ({
    where: `src/data/facts.json, note ${key}`,
    html,
  }));
  return [...links, ...notes];
}

function textsOfLinks(): PageText[] {
  const links = JSON.parse(read('src/data/links.json')) as LinkData[];
  return links.map(({ id, op }) => ({ where: `src/data/links.json, link ${id}`, html: op ?? '' }));
}

/** The words about the pairs of cities that have a page of their own. */
function textsOfPairs(): PageText[] {
  const file = 'pages/pairs.json';
  if (!exists(file)) return [];
  return stringsIn(read(file))
    .filter(isText)
    .map((html) => ({ where: file, html }));
}

/** Every text of the page, of the extra pages and of the lists. */
export function pageTexts(): PageText[] {
  const page = read('src/index.html').replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, '');
  const all = [
    { where: 'src/index.html', html: page },
    ...textsOfPrograms(),
    ...textsOfFacts(),
    ...textsOfLinks(),
    ...textsOfPairs(),
  ];
  return all.filter(({ html }) => html);
}
