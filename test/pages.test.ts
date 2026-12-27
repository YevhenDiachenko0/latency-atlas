// Checks the pages and the ways between them: every link and every old address leads to something, and each major route has a page of its own with its times.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { city, isWeather, route } from '../src/model/routes.ts';
import { labeledTime } from '../src/text/format.ts';
import { ROUTE_PAGES } from '../src/text/pages.ts';
import { buildSite } from '../tools/build.ts';
import { expectNone } from '../tools/expect.ts';
import { readPages } from '../tools/page.ts';
import { publicPage, redirects } from '../tools/search.ts';

const src = path.join(import.meta.dirname, '../src');
const read = (file: string): string => fs.readFileSync(path.join(src, file), 'utf8');
const map = read('index.html');
const deck = read('deck.html');
const pages = readPages();
const files = fs.readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((file) => /\.(?:ts|html)$/.test(file));

const placesOnDeck = new Set([...deck.matchAll(/ id="([\w-]+)"/g)].map(([, id]) => id));

/** What the map can show, such as nyc-lon, shock-nyc-rain or radio. */
function isOnMap(address: string): boolean {
  const words = address.split('-').filter((word) => !isWeather(word));
  const [first, second] = words;
  return first === 'radio' || Boolean((city[first] || first === 'shock') && city[second]);
}

/** An address on the site leads to a page, and what follows after the # is a part of the deck or something that the map can show. */
function leadsSomewhere(address: string): boolean {
  const [, name, place] = /^\/(?:([\w-]+)\/)?(?:#([\w-]+))?$/.exec(address) ?? [null];
  if (name === null || !pages.some(({ at }) => at === (name ?? ''))) return false;
  if (!place) return true;
  return name === 'how-it-works' ? placesOnDeck.has(place) : isOnMap(place);
}

test('links from the map lead to a part of the deck', () => {
  const links = files.flatMap((file) =>
    [...read(file).matchAll(/\$\{DECK\}#([\w-]+)/g)].map(([, id]) => ({ file, id })),
  );
  const lost = links.filter(({ id }) => !placesOnDeck.has(id)).map(({ file, id }) => `#${id} in src/${file}`);
  expectNone(lost, 'Give the part of src/deck.html this id, or correct the link.');
});

test('every link between the pages leads to something', () => {
  const links = pages.flatMap(({ at, html }) =>
    [...html.matchAll(/ href="(\/[^"]*)"/g)].map(([, address]) => ({ at, address })),
  );
  const lost = links.filter(({ address }) => !/\.\w+$/.test(address) && !leadsSomewhere(address));
  expectNone(
    lost.map(({ at, address }) => `${address} on the page /${at}`),
    'Correct the link. src/text/pages.ts and src/ui/address.ts say how an address looks.',
  );
});

test('each major route has a page of its own, with its times and their sources', () => {
  const words = (html: string): string => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
  const wrong = [...ROUTE_PAGES].flatMap(([name, pair]) => {
    const [a, b] = pair.split('-');
    const page = pages.find(({ at }) => at === name);
    if (!page) return [`/${name}/ is missing`];
    const html = publicPage({ address: 'https://example.org', name: 'Test' }, page);
    const read = (pattern: RegExp): string => words(pattern.exec(html)?.[1] ?? '');
    const time = labeledTime(route(a, b, 'clear'));
    const cable = labeledTime(route(a, b, 'both'));
    const about = read(/<meta name="description" content="([^"]*)/);
    const card = /<aside id="card"[^>]*>([\s\S]*?)<\/aside>/.exec(html)?.[1] ?? '';
    const checks: Record<string, boolean> = {
      title: read(/<title>([^<]*)/) === `${city[a].n} to ${city[b].n} latency: ${time} one way`,
      description: about.includes(time) && about.includes(cable),
      cities:
        read(/id="from"([\s\S]*?)<\/button>/).endsWith(city[a].n) &&
        read(/id="to"([\s\S]*?)<\/button>/).endsWith(city[b].n),
      time: read(/<p id="time"[^>]*>([\s\S]*?)<\/p>/) === `${time} one way`,
      card: words(card).includes(cable) && /<dt>Time<\/dt>.*?href="https:/.test(card),
      address: html.includes(`<link rel="canonical" href="https://example.org/${name}/">`),
      'link on the deck': pages[1].html.includes(`href="/${name}/"`),
    };
    return Object.keys(checks)
      .filter((part) => !checks[part])
      .map((part) => `/${name}/: ${part}`);
  });
  expectNone(wrong, 'Look at routePage in tools/page.ts and at src/text/route.ts.');
});

test('the parts that stood below the map until December 2026 keep their addresses', () => {
  const moved = /\/\^#\(([\w|]+)\)\$\//.exec(map)?.[1].split('|') ?? [];
  expectNone(
    moved.filter((id) => !placesOnDeck.has(id)),
    'Old links lead to these parts of the deck. Give the parts their ids back.',
  );
  if (!moved.length) throw new Error('The test finds no old addresses. Did the first script of src/index.html change?');
});

test('the addresses of the pages that are gone, and of the way back on a route, lead to a page', () => {
  const ends = redirects()
    .trim()
    .split('\n')
    .map((line) => line.split(' ')[1]);
  expectNone(
    ends.filter((end) => !leadsSomewhere(end)),
    'Correct MOVED or otherNames in tools/search.ts.',
  );
});

test('without scripts, the number behind each statement leads to its sources', () => {
  const page = pages[1].html;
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
    const files = [...pages.flatMap(({ at }) => asksFor(path.join(at, 'index.html'))), ...kept];
    expectNone(
      files.filter((file) => !fs.existsSync(path.join(site, file))),
      'Correct the names in usePublicNames or longCaching in tools/build.ts.',
    );
    if (kept.length < 4) throw new Error('The test finds no files that browsers keep. Did _headers change?');
  } finally {
    fs.rmSync(folder, { recursive: true });
  }
});
