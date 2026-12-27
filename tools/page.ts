// Puts the two pages together. Both get the icons and the last lines, and the deck gets the texts and numbers that come from the data.
// So the lists stand in the HTML already, where search engines and visitors without JavaScript can read them.
import fs from 'node:fs';
import path from 'node:path';
import { setFacts } from '../src/data/facts.ts';
import { city, DETOUR, FIT, lightRoute, route, usedLinks } from '../src/model/routes.ts';
import { fastestInWords, oneWay, timesInWords, weatherButtons } from '../src/text/answer.ts';
import { costOf, dayTraderDots } from '../src/text/costs.ts';
import { duelRows, winsInWords } from '../src/text/duel.ts';
import { iconSvg, joinUnits, labeledTime } from '../src/text/format.ts';
import { bookInChicago, bookInNewJersey, ROAD, STEP_BUTTONS, STEPS } from '../src/text/lesson.ts';
import { proofLabel } from '../src/text/links.ts';
import { evidence, type Note, sourceList } from '../src/text/notes.ts';
import { MESSAGES, rateRows } from '../src/text/rates.ts';
import {
  FIRST_LINKS,
  gridRows,
  LINK_ORDERS,
  linkDetails,
  linkListIntro,
  linkRow,
  radioListIntro,
  radioRowHtml,
  radioRows,
  radioTab,
  sortRadioRows,
} from '../src/text/tables.ts';
import { flareDots, rainChart } from '../src/text/weather.ts';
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

/** A statement without its number, with the word before it, or a list of sources that is still empty. */
const NOTE_OR_LIST =
  /([^\s<>]*)<sup data-f="([^"]+)"><\/sup>|<details class="cites"(?: data-f="([^"]+)")?>(?=<\/details>)/g;

/** Numbers the statements of each part from 1. The number leads to the row in the next list of sources. */
function fillNotes(deck: string, all: Facts): string {
  return deck.replace(/<section [^>]*id="(\w+)">[\s\S]*?<\/section>/g, (section, id: string) => {
    if (!section.includes('class="cites"')) return section;
    const names: string[] = [];
    let lists = 1;
    let notes = new Map<string, Note>();
    const add = (name: string): number => {
      if (!names.includes(name)) names.push(name);
      const number = names.indexOf(name) + 1;
      notes.set(name, [number, name]);
      return number;
    };
    return section.replace(NOTE_OR_LIST, (found, word?: string, statement?: string, inDrawing?: string) => {
      const list = lists > 1 ? id + lists : id;
      if (statement) {
        const { remarks, sources } = evidence(statement, all);
        if (!remarks.length && !sources.length) throw new Error(`Nothing stands behind the statement "${statement}"`);
        const number = add(statement);
        const note = `<sup data-f="${statement}"><a href="#${list}-${number}" aria-label="Note ${number}: sources">${number}</a></sup>`;
        // The number never starts a new line.
        return word ? `<span class="nb">${word}${note}</span>` : note;
      }
      for (const name of inDrawing?.split(' ') ?? []) add(name);
      const rows = sourceList(
        [...notes.values()].sort(([m], [n]) => m - n),
        all,
        list,
      );
      lists++;
      notes = new Map();
      return found + rows;
    });
  });
}

/** Everything on the deck that the data decide and that stands there before the visitor has chosen anything. */
function fillDeck(deck: string): string {
  // JSON has no types of its own. npm run data writes this file in the shape of Facts.
  const all = JSON.parse(source('data/facts.json')) as Facts;
  setFacts(all);
  const steps = STEPS.map(({ h, p }, i) => `<li${i ? '' : ' class="on"'}><h3>${h}</h3>${p}</li>`);
  const links = [...usedLinks].sort(LINK_ORDERS.top).slice(0, FIRST_LINKS);
  const towers = sortRadioRows(radioRows().filter((row) => radioTab(row) === 'mw'));
  const cost = costOf('ask', 100);
  const texts: Record<string, string> = {
    'bk-chi': bookInChicago(STEPS[0]),
    'bk-nj': bookInNewJersey(STEPS[0]),
    road: ROAD,
    'st-n': STEP_BUTTONS,
    'st-p': steps.join(''),
    'bk-you': cost.book,
    sizev: cost.size,
    bill: cost.bill,
    daytraders: dayTraderDots(),
    grid: gridRows('clear'),
    'aft-hf': labeledTime(route('chi', 'lon', 'clear')),
    'aft-fib': labeledTime(route('chi', 'lon', 'both')),
    rates: rateRows(MESSAGES[0]),
    fade: rainChart(),
    airsay: radioListIntro(),
    airlist: towers.map(radioRowHtml).join(''),
    won: winsInWords(0, 0),
    duel: duelRows(0, 0),
    ledsay: linkListIntro(),
    ledger: links.map((link) => linkRow(link).replace('</details>', (end) => linkDetails(link) + end)).join(''),
  };
  const fit: Record<string, number> = { sea: percent(DETOUR.sea), land: percent(DETOUR.land), ...FIT };
  const withTexts = Object.entries(texts).reduce((html, [id, text]) => fill(html, id, text), deck);
  const withDots = withTexts.replace(
    /<dd><b>[^<]+<\/b>[^<]* about (\d+) times[\s\S]*?(?=<\/dd>)/g,
    (text, count) => text + flareDots(Number(count)),
  );
  return fillNotes(withDots, all)
    .replace(/(<span class="fit" data-v="(\w+)">)/g, (_, start, name) => start + fit[name])
    .replace(
      /(<span data-n="([^"]+)">)/g,
      (_, start, label) => start + usedLinks.filter((link) => proofLabel(link) === label).length,
    );
}

/** The answer for the route that the map shows first. */
function fillMap(map: string): string {
  const best = route('nyc', 'lon', 'clear');
  const cable = route('nyc', 'lon', 'both');
  const texts: Record<string, string> = {
    time: joinUnits(oneWay(best)),
    why: joinUnits(fastestInWords(best, cable)),
    play: iconSvg('pause'),
    sum: timesInWords(city.nyc.n, city.lon.n, { light: lightRoute('nyc', 'lon'), best, cable }),
    wx: weatherButtons('clear'),
  };
  const still = fs.readFileSync(path.join(root, 'src/still.webp')).toString('base64');
  const withStill = put(map, 'src="still.webp"', () => `src="data:image/webp;base64,${still}"`);
  return Object.entries(texts).reduce((html, [id, text]) => fill(html, id, text), withStill);
}

/** One of the two pages, complete but for its scripts and styles. */
export function readPage(file: PageFile): string {
  let html = source(file);
  html = html.replace(/<!-- (icons\.svg|footer\.html) -->\n/g, (_, part: string) => source(part));
  if (file === 'deck.html') html = fillDeck(html);
  if (file === 'index.html') html = fillMap(html);
  return keepUnitsInBody(html);
}

// node tools/page.ts deck.html prints a page. The server for development uses that.
if (import.meta.main) process.stdout.write(readPage(process.argv[2] as PageFile));
