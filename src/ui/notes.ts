// The small dark boxes: the number after a statement opens its sources, and a trading word opens its meaning.
// Also the list of sources at the end of each part of the page.
import { facts } from '../data/facts.ts';
import { escapeHtml } from '../text/format.ts';
import { STEPS } from '../text/lesson.ts';
import { allSources } from '../text/sources.ts';
import type { Facts, LinkFacts, Source } from '../types.ts';
import { $ } from './dom.ts';

/** The part of the page in which something stands. Each part counts its notes from 1. */
function partOf(element: Element): Element {
  const part = element.closest('section');
  if (!part) throw new Error('A note or a word stands outside of all sections of the page');
  return part;
}

// ---------- numbered notes

/** The number of a note is the place of its name in this list. */
const noteNames = new Map<Element, string[]>();
function notesOf(part: Element): string[] {
  const known = noteNames.get(part);
  if (known) return known;
  const names = part.id === 'story' ? namesInLesson(part) : [];
  noteNames.set(part, names);
  return names;
}
const namesIn = (root: Element, selector = 'sup[data-f]'): string[] =>
  [...root.querySelectorAll<HTMLElement>(selector)].map((note) => note.dataset.f ?? '');
/** Only one step of the lesson is on the page. All steps get their numbers now, so that they count on from step to step. */
function namesInLesson(part: Element): string[] {
  const inSteps = STEPS.flatMap((step) => [...step.p.matchAll(/data-f="([^"]+)"/g)].map((match) => match[1]));
  return [...new Set([...namesIn(part, '.lede sup[data-f]'), ...inSteps])];
}

/** What stands behind a statement. */
interface Evidence {
  /** Our own words, such as how a number was worked out. */
  remarks: string[];
  sources: Source[];
}
/** Finds the evidence by names of facts or links, separated by spaces: "aurora link:chi-nyc-mw". */
function evidence(names: string, all: Facts): Evidence {
  const remarks: string[] = [];
  const ids = new Set<number>();
  for (const name of names.split(' ')) {
    if (name.startsWith('link:')) {
      const link: LinkFacts | undefined = all.links[name.slice(5)];
      for (const id of [...(link?.t?.s ?? []), ...(link?.s ?? [])]) ids.add(id);
    } else if (all.fact[name]) {
      const [remark, sources] = all.fact[name];
      if (remark) remarks.push(remark);
      for (const id of sources) ids.add(id);
    }
  }
  return { remarks, sources: [...ids].map((id) => all.src[id]) };
}

/** Puts a number that opens the sources behind each statement. Before the sources have loaded it does nothing. */
export function numberNotes(root: Element): void {
  const all = facts();
  if (!all) return;
  for (const note of root.querySelectorAll<HTMLElement>('sup[data-f]')) {
    const name = note.dataset.f ?? '';
    const { remarks, sources } = evidence(name, all);
    if (!sources.length && !remarks.length) {
      note.textContent = '';
      continue;
    }
    const names = notesOf(partOf(note));
    if (!names.includes(name)) names.push(name);
    const number = names.indexOf(name) + 1;
    joinToLastWord(note);
    note.innerHTML = `<button type="button" aria-label="Note ${number}: sources" aria-haspopup="dialog">${number}</button>`;
  }
}
/** A number never starts a new line: it shares a box without line breaks with the word before it. */
function joinToLastWord(note: HTMLElement): void {
  const text = note.previousSibling;
  if (!(text instanceof Text) || note.closest('.nb')) return;
  const word = /\S+$/.exec(text.data);
  if (!word) return;
  const before = text.previousSibling;
  const box = document.createElement('span');
  box.className = 'nb';
  text.data = text.data.slice(0, word.index);
  note.before(box);
  // If only a period stands between a button or a link and the number, the button moves into the box as well.
  const onlyPunctuation = word.index === 0 && !/[\p{L}\p{N}]/u.test(word[0]);
  if (onlyPunctuation && before instanceof Element) box.append(before);
  box.append(word[0], note);
}

/** Numbers all notes on the page and fills the lists of sources. Runs once, when the sources have loaded. */
export function showAllNotes(): void {
  const all = facts();
  if (!all) return;
  numberNotes(document.body);
  for (const list of document.querySelectorAll<HTMLElement>('details.cites')) fillSourceList(list, all);
  const title = $('srcs').previousElementSibling;
  if (title) title.textContent = `All sources, A to Z: ${allSources().size.toLocaleString('en-GB')}`;
}
function fillSourceList(list: HTMLElement, all: Facts): void {
  const names = notesOf(partOf(list));
  // Statements in a drawing have no number of their own. The list names them, and they come last.
  const more = (list.dataset.f ?? '').split(' ').filter(Boolean);
  for (const name of more) if (!names.includes(name)) names.push(name);
  // Rain and solar storms count their notes together, but each of the two has its own list.
  const half = list.closest('.rainy,.sunny');
  const wanted = half && new Set([...namesIn(half), ...more]);
  /** The note in which a source stands first, by its address. */
  const firstNote = new Map<string, number>();
  const rows = names.map((name, i) => {
    if (wanted && !wanted.has(name)) return '';
    const number = i + 1;
    const { remarks, sources } = evidence(name, all);
    const links = sources.map(([title, url]) => {
      const earlier = firstNote.get(url);
      if (!earlier) firstNote.set(url, number);
      const text = earlier ? `as in note ${earlier}` : escapeHtml(title);
      return `<a href="${escapeHtml(url)}" title="${escapeHtml(title)}" target="_blank" rel="noopener">${text}</a>`;
    });
    return `<li value="${number}">${links.join('; ') || escapeHtml(remarks[0])}</li>`;
  });
  list.innerHTML = `<summary>Sources for this part: ${firstNote.size}</summary><ol>${rows.join('')}</ol>`;
}

// ---------- the box under a number or a word

/** Opens the box below the button, or above it if there is no room below. */
function showBox(button: HTMLElement, label: string, html: string): void {
  const box = $('fn');
  const at = button.getBoundingClientRect();
  box.setAttribute('aria-label', label);
  box.innerHTML = html;
  box.showPopover();
  const width = box.offsetWidth;
  const height = box.offsetHeight;
  const below = at.bottom + 8 + height < innerHeight || at.top < height + 12;
  const top = below ? at.bottom + 8 : at.top - height - 8;
  box.style.left = `${Math.max(10, Math.min(innerWidth - width - 10, at.left - 24))}px`;
  box.style.top = `${Math.max(10, top)}px`;
}

function openNote(button: HTMLElement): void {
  const all = facts();
  const names = button.parentElement?.dataset.f;
  if (!all || !names) return;
  const { remarks, sources } = evidence(names, all);
  const words = remarks.map((remark) => `<p>${escapeHtml(remark)}</p>`);
  const links = sources.map(
    ([title, url]) => `<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(title)}</a></li>`,
  );
  showBox(
    button,
    'Sources of this statement',
    `<b>Note ${button.textContent}</b>${words.join('')}<ul>${links.join('')}</ul>`,
  );
}

function openWord(button: HTMLElement): void {
  const word = button.dataset.w ?? '';
  const term = [...document.querySelectorAll('#words dt')].find((dt) => {
    const name = dt.textContent.toLowerCase();
    return name.split(',')[0] === word || name.includes(`(${word})`);
  });
  const text = term?.nextElementSibling?.cloneNode(true);
  if (!term || !(text instanceof Element)) throw new Error(`The glossary has no entry for "${word}"`);
  for (const note of text.querySelectorAll('sup')) note.remove();
  showBox(
    button,
    'Meaning of this word',
    `<b>${term.textContent}</b><p>${text.innerHTML}</p><p><a href="#words">Glossary</a></p>`,
  );
}

/** The button that opened the box. */
let opener: HTMLElement | null = null;
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>('sup[data-f] button,button.w');
  if (!button) return;
  opener = button;
  if (button.classList.contains('w')) openWord(button);
  else openNote(button);
  // Opened by keyboard: go to the first source. When the box closes, the focus goes back to the button.
  if (event.detail === 0) ($('fn').querySelector('a') ?? $('fn')).focus({ preventScroll: true });
});
$('fn').addEventListener('beforetoggle', (event) => {
  if (event.newState === 'closed' && $('fn').contains(document.activeElement)) opener?.focus({ preventScroll: true });
});

// ---------- words with a meaning

/** Trading words that the glossary explains. */
const WORDS = [
  'price-time priority',
  'latency arbitrage',
  'adverse selection',
  'matching engine',
  'market maker',
  'stale quote',
  'order book',
  'price impact',
  'speed bump',
  'bid',
  'ask',
  'spread',
  'tick',
  'ionosphere',
  'dB',
  'hop',
  'frequency',
];
const ANY_WORD = new RegExp(`\\b(${WORDS.join('|')})s?\\b`, 'i');

/** The words that already have a button in each part of the page. */
const explained = new WeakMap<Element, Set<string>>();
function explainedIn(root: Element): Set<string> {
  // Only one step of the lesson is on the page, so each step explains its words again.
  if (root.id === 'st-p') return new Set();
  const part = partOf(root);
  const words = explained.get(part) ?? new Set<string>();
  explained.set(part, words);
  return words;
}

/** Makes a button of the first use of each trading word. */
export function gloss(root: Element): void {
  const known = explainedIn(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  // First collect all texts, then change them, because new buttons would confuse the walker.
  const texts: Text[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (text instanceof Text && !text.parentElement?.closest('button,a,sup')) texts.push(text);
  }
  for (const text of texts) explainWords(text, known);
}
function explainWords(text: Text, known: Set<string>): void {
  let rest = text;
  let match = ANY_WORD.exec(rest.data);
  while (match) {
    const [found, word] = match;
    const place = rest.splitText(match.index);
    rest = place.splitText(found.length);
    const name = word.toLowerCase();
    if (!known.has(name)) {
      known.add(name);
      place.replaceWith(wordButton(name, found));
    }
    match = ANY_WORD.exec(rest.data);
  }
}
function wordButton(name: string, text: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'w';
  button.dataset.w = name;
  button.setAttribute('aria-haspopup', 'dialog');
  button.textContent = text;
  return button;
}
