// Checks the ways between the map and the deck, and to their files: every link, and every address from the time before there were two pages, leads to something.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { city, isWeather } from '../src/model/routes.ts';
import { buildSite } from '../tools/build.ts';
import { expectNone } from '../tools/expect.ts';
import { readPage } from '../tools/page.ts';
import { redirects } from '../tools/search.ts';

const src = path.join(import.meta.dirname, '../src');
const read = (file: string): string => fs.readFileSync(path.join(src, file), 'utf8');
const map = read('index.html');
const deck = read('deck.html');
const files = fs.readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(?:ts|html)$/.test(file));

const placesOnDeck = new Set([...deck.matchAll(/ id="([\w-]+)"/g)].map(([, id]) => id));

/** What the map can show, such as nyc-lon, shock-nyc-rain or radio. */
function isOnMap(address: string): boolean {
  const words = address.split('-').filter((word) => !isWeather(word));
  const [first, second] = words;
  return first === 'radio' || Boolean((city[first] || first === 'shock') && city[second]);
}

test('links from the map lead to a part of the deck', () => {
  const links = files.flatMap((file) =>
    [...read(file).matchAll(/(?:\$\{DECK\}|how-it-works\/)#([\w-]+)/g)].map(([, id]) => ({ file, id })),
  );
  const lost = links.filter(({ id }) => !placesOnDeck.has(id)).map(({ file, id }) => `#${id} in src/${file}`);
  expectNone(lost, 'Give the part of src/deck.html this id, or correct the link.');
});

test('links from the deck lead to something on the map', () => {
  const links = [...deck.matchAll(/href="\.\.\/#([\w-]+)"/g)].map(([, address]) => address);
  expectNone(
    links.filter((address) => !isOnMap(address)),
    'Correct the link in src/deck.html. src/ui/address.ts says how an address looks.',
  );
});

test('the parts that stood below the map until December 2026 keep their addresses', () => {
  const moved = /\/\^#\(([\w|]+)\)\$\//.exec(map)?.[1].split('|') ?? [];
  expectNone(
    moved.filter((id) => !placesOnDeck.has(id)),
    'Old links lead to these parts of the deck. Give the parts their ids back.',
  );
  if (!moved.length) throw new Error('The test finds no old addresses. Did the first script of src/index.html change?');
});

test('the addresses of the pages that are gone lead to the map or the deck', () => {
  const ends = redirects()
    .trim()
    .split('\n')
    .map((line) => line.split(' ')[1]);
  const lost = ends.filter((end) => {
    const [page, place] = end.split('#');
    if (page === '/') return place !== undefined && !isOnMap(place);
    return page !== '/how-it-works/' || (place !== undefined && !placesOnDeck.has(place));
  });
  expectNone(lost, 'Correct the list MOVED in tools/search.ts.');
});

test('without scripts, the number behind each statement leads to its sources', () => {
  const page = readPage('deck.html');
  const rows = new Map(
    [...page.matchAll(/<li value="\d+" id="([\w-]+)">(.*?)<\/li>/g)].map(([, id, text]) => [id, text]),
  );
  const notes = [...page.matchAll(/<sup data-f="([^"]+)">(?:<a href="#([\w-]+)")?/g)];
  if (!notes.length) throw new Error('The test finds no notes. Did fillNotes in tools/page.ts change?');
  expectNone(
    notes.filter(([, , row]) => !rows.get(row)).map(([, names]) => names),
    'Give the part a <details class="cites"></details> after its last statement, and check the name in research/.',
  );
});

test('the public site has every file that its pages ask for', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-public-'));
  try {
    const site = path.join(folder, 'site');
    await buildSite({ folder: site, offlineFile: path.join(folder, 'offline.html'), site: 'https://example.org' });
    const asksFor = (page: string): string[] => {
      const html = fs.readFileSync(path.join(site, page), 'utf8');
      const [, later] = /window\.NAMES=(\{.*?\})/.exec(html) ?? [];
      const inPage = [...html.matchAll(/(?:src|href)="([^":#]+\.\w+)"/g)].map(([, file]) => file);
      return [
        ...inPage.map((file) => (file.startsWith('/') ? file.slice(1) : path.join(path.dirname(page), file))),
        ...Object.values(JSON.parse(later) as Record<string, string>),
      ];
    };
    const kept = fs.readFileSync(path.join(site, '_headers'), 'utf8').match(/(?<=^\/).+/gm) ?? [];
    const files = [...asksFor('index.html'), ...asksFor('how-it-works/index.html'), ...kept];
    expectNone(
      files.filter((file) => !fs.existsSync(path.join(site, file))),
      'Correct the names in usePublicNames or longCaching in tools/build.ts.',
    );
    if (kept.length < 4) throw new Error('The test finds no files that browsers keep. Did _headers change?');
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
});
