// Puts the pages together: the map, the deck, and the map once more for each major route. All get the icons and the last lines, and the texts and numbers that come from the data.
// So the lists stand in the HTML already, where search engines and visitors without JavaScript can read them.
import fs from 'node:fs';
import path from 'node:path';
import { setFacts } from '../src/data/facts.ts';
import { stillFor } from '../src/map/stills.ts';
import { city, DETOUR, FIT, lightRoute, route, usedLinks } from '../src/model/routes.ts';
import { areLong, fastestInWords, oneWay, timesInWords, weatherButtons } from '../src/text/answer.ts';
import { costOf, dayTraderDots } from '../src/text/costs.ts';
import { duelRows, winsInWords } from '../src/text/duel.ts';
import { escapeHtml, iconSvg, joinUnits, labeledTime } from '../src/text/format.ts';
import { bookInChicago, bookInNewJersey, ROAD, STEP_BUTTONS, STEPS } from '../src/text/lesson.ts';
import { evidence, type Note, sourceList } from '../src/text/notes.ts';
import { ROUTE_PAGES } from '../src/text/pages.ts';
import { MESSAGES, rateRows } from '../src/text/rates.ts';
import { routeCard, routeDescription, routeTitle } from '../src/text/route.ts';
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
type PageFile = 'index.html' | 'deck.html' | '404.html';

/** One page of the site. */
export interface Page {
  /** Its folder: how-it-works, new-york-to-london, or nothing for the map. */
  at: string;
  html: string;
}

const source = (file: string): string => fs.readFileSync(path.join(root, 'src', file), 'utf8');

// JSON has no types of its own. npm run data writes this file in the shape of Facts.
const all = JSON.parse(source('data/facts.json')) as Facts;
setFacts(all);

/** Replaces the one place that fits, or says that it's gone. */
function put(html: string, place: RegExp, text: (...found: string[]) => string): string {
  if (html.search(place) < 0) throw new Error(`The page has no place for ${place}`);
  return html.replace(place, (...found) => text(...found));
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
function fillNotes(deck: string): string {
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
  return fillNotes(withDots).replace(/(<span class="fit" data-v="(\w+)">)/g, (_, start, name) => start + fit[name]);
}

/** The route that the start page shows. src/index.html names it. */
const START = 'nyc-lon';

/** Writes the answer for a route into the map, so that it stands there before the script has started. */
function fillMap(map: string, pair: string): string {
  const [a, b] = pair.split('-');
  const best = route(a, b, 'clear');
  const cable = route(a, b, 'both');
  const texts: Record<string, string> = {
    time: joinUnits(oneWay(best)),
    why: joinUnits(fastestInWords(best, cable)),
    play: iconSvg('pause'),
    sum: timesInWords(city[a].n, city[b].n, { light: lightRoute(a, b), best, cable }),
    wx: weatherButtons('clear'),
  };
  const still = fs.readFileSync(path.join(root, `src/stills/${stillFor(a, b).name}.webp`)).toString('base64');
  const withStill = put(map, /src="\/stills\/atlantic\.webp"/, () => `src="data:image/webp;base64,${still}"`);
  return Object.entries(texts).reduce((html, [id, text]) => fill(html, id, text), withStill);
}

/** The map as the page of one major route: with its own title, description, cities and sources. */
function routePage(map: string, pair: string): string {
  const [a, b] = pair.split('-');
  const title = escapeHtml(routeTitle(a, b));
  const about = escapeHtml(routeDescription(a, b));
  const cities = [a, b].map((id) => escapeHtml(city[id].n));
  let html = put(map, /<title>.*<\/title>/, () => `<title>${title}</title>`);
  html = put(html, /(property="og:title" content=")[^"]*/, (_, start) => start + title);
  html = put(html, /(name="description" content=")[^"]*/, (_, start) => start + about);
  html = put(html, /(property="og:description" content=")[^"]*/, (_, start) => start + about);
  html = put(html, /#nyc-lon(?=\)\?\$)/, () => `#${pair}`);
  html = put(html, /(id="from".*?class="n">)[^<]*(.*?id="to".*?class="n">)[^<]*/, (_, from, to) =>
    [from, to].map((start, i) => start + cities[i]).join(''),
  );
  if (areLong(city[a].n, city[b].n)) html = put(html, /<div id="ask"/, (tag) => `${tag} class="long"`);
  return fill(fillMap(html, pair), 'card', routeCard(a, b));
}

/** A file of src/ with the icons and the last lines. */
const withParts = (file: PageFile): string =>
  source(file).replace(/<!-- (icons\.svg|footer\.html) -->\n/g, (_, part: string) => source(part));

/** All pages of the site, complete but for their scripts and styles. The map comes first, then the deck, then the routes. */
export function readPages(): Page[] {
  const map = withParts('index.html');
  const pages = [
    { at: '', html: fillMap(map, START) },
    { at: 'how-it-works', html: fillDeck(withParts('deck.html')) },
    ...[...ROUTE_PAGES].map(([at, pair]) => ({ at, html: routePage(map, pair) })),
  ];
  return pages.map(({ at, html }) => ({ at, html: keepUnitsInBody(html) }));
}

/** The page for wrong addresses. */
export const lostPage = (): string => withParts('404.html');

// node tools/page.ts prints all pages. The server for development uses that.
if (import.meta.main) process.stdout.write(JSON.stringify(readPages()));
