// Puts the two pages together. Both get the icons and the last lines, and the deck gets the texts and numbers that come from the data.
// So the lists stand in the HTML already, where search engines and visitors without JavaScript can read them.
import fs from 'node:fs';
import path from 'node:path';
import { setFacts } from '../src/data/facts.ts';
import { DETOUR, FIT, route, usedLinks } from '../src/model/routes.ts';
import { labeledTime } from '../src/text/format.ts';
import { STEPS } from '../src/text/lesson.ts';
import { proofLabel } from '../src/text/links.ts';
import {
  FIRST_LINKS,
  gridRows,
  LINK_ORDERS,
  linkListIntro,
  linkRow,
  radioListIntro,
  radioRowHtml,
  radioRows,
  radioTab,
  sortRadioRows,
} from '../src/text/tables.ts';
import type { Facts } from '../src/types.ts';
import { root } from './bundle.ts';
import { keepUnitsInBody } from './units.ts';

/** The map, the deck, and the page for wrong addresses, as src/ names them. */
export type PageFile = 'index.html' | 'deck.html' | '404.html';

const source = (file: string): string => fs.readFileSync(path.join(root, 'src', file), 'utf8');

/** Replaces the one place that fits, or says that it's gone. */
function put(html: string, place: RegExp | string, text: (...found: string[]) => string): string {
  const result = html.replace(place, (...found) => text(...found));
  if (result === html) throw new Error(`The page has no place for ${place}`);
  return result;
}
/** Writes into an empty element. */
function fill(html: string, id: string, text: string): string {
  const element = new RegExp(`(<([a-z]+)[^>]* id="${id}"[^>]*>)(</\\2>)`);
  return put(html, element, (_, start, _name, end) => start + text + end);
}

const percent = (factor: number): number => Math.round((factor - 1) * 100);

/** Everything on the deck that the data decide and that stands there before the visitor has chosen anything. */
function fillDeck(deck: string): string {
  // JSON has no types of its own. npm run data writes this file in the shape of Facts.
  setFacts(JSON.parse(source('data/facts.json')) as Facts);
  const steps = STEPS.map(({ h, p }, i) => `<li${i ? '' : ' class="on"'}><h3>${h}</h3>${p}</li>`);
  const links = [...usedLinks].sort(LINK_ORDERS.top).slice(0, FIRST_LINKS);
  const towers = sortRadioRows(radioRows().filter((row) => radioTab(row) === 'mw'));
  const texts: Record<string, string> = {
    'st-p': steps.join(''),
    grid: gridRows('clear'),
    'aft-hf': labeledTime(route('chi', 'lon', 'clear')),
    'aft-fib': labeledTime(route('chi', 'lon', 'both')),
    airsay: radioListIntro(),
    airlist: towers.map(radioRowHtml).join(''),
    ledsay: linkListIntro(),
    ledger: links.map(linkRow).join(''),
  };
  const fit: Record<string, number> = { sea: percent(DETOUR.sea), land: percent(DETOUR.land), ...FIT };
  const withTexts = Object.entries(texts).reduce((html, [id, text]) => fill(html, id, text), deck);
  return withTexts
    .replace(/(<span class="fit" data-v="(\w+)">)/g, (_, start, name) => start + fit[name])
    .replace(
      /(<span data-n="([^"]+)">)/g,
      (_, start, label) => start + usedLinks.filter((link) => proofLabel(link) === label).length,
    );
}

/** One of the two pages, complete but for its scripts and styles. */
export function readPage(file: PageFile): string {
  let html = source(file);
  html = html.replace(/<!-- (icons\.svg|footer\.html) -->\n/g, (_, part: string) => source(part));
  if (file === 'deck.html') html = fillDeck(html);
  return keepUnitsInBody(html);
}
