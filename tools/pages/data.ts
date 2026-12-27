// What the extra pages are made from: the sources, the main page and the words about pairs of cities.
// Whoever imports this file has also loaded the sources for all functions in src/text/.
import fs from 'node:fs';
import path from 'node:path';
import { setFacts } from '../../src/data/facts.ts';
import { city, WEATHERS } from '../../src/model/routes.ts';
import type { Facts, WeatherId } from '../../src/types.ts';

const root = path.join(import.meta.dirname, '../..');
const read = (file: string): string => fs.readFileSync(path.join(root, file), 'utf8');

export const sources = JSON.parse(read('src/data/facts.json')) as Facts;
setFacts(sources);

/** The four kinds of weather, clear sky first. */
export const WEATHER = Object.keys(WEATHERS) as WeatherId[];

/** The main page as it stands in src/. The extra pages take the icons, the lesson and the last line from it. */
export const mainPage = read('src/index.html');

/** One entry of pages/pairs.json: the words of a page about two cities. {fact-id} and {link:key} in them become notes. */
export interface PairText {
  a: string;
  b: string;
  lead: string;
  /** Paragraphs about the route. */
  text: string[];
  /** Describes the picture in pages/img/. */
  alt: string;
}

export interface CityPair extends PairText {
  /** Name of the page and of its address: New York to London, new-york-london. */
  name: string;
  slug: string;
  /** The picture of the route on the map, if there is one. */
  picture?: string;
}

const slugOf = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** All pairs of cities that have a page of their own. */
export function cityPairs(): CityPair[] {
  const texts = JSON.parse(read('pages/pairs.json')) as PairText[];
  return texts.map((text) => {
    const from = city[text.a].n;
    const to = city[text.b].n;
    const slug = slugOf(`${from} ${to}`);
    const picture = path.join(root, 'pages/img', `${slug}.jpg`);
    return { ...text, name: `${from} to ${to}`, slug, picture: fs.existsSync(picture) ? picture : undefined };
  });
}
