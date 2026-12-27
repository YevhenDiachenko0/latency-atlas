// Writes the extra pages of the public site: one for each important pair of cities, the full tables, the lesson as text, and the files for search engines.
// tools/build.ts does this when it knows the public address: SITE=https://example.org npm run build
// All numbers come from the same code as the map. The words about a pair stand in pages/pairs.json, its picture in pages/img/.
import fs from 'node:fs';
import path from 'node:path';
import { DATA } from '../../src/data/index.ts';
import { cityPairs, mainPage } from './data.ts';
import { type Page, renderPage, type Site } from './frame.ts';
import { lessonPage } from './lesson.ts';
import { pairPage } from './pair-page.ts';
import { type Content, findChanges, robots, saveChanges, sitemap } from './search.ts';
import { cableLinksPage, dataCentersPage, radioLinksPage, timesPage } from './tables.ts';

const notFound = (site: Site): Page => ({
  at: '404',
  title: `Page not found, ${site.name}`,
  description: 'This page does not exist.',
  crumb: 'Not found',
  hidden: true,
  body: `<header><div><h1>Page not found</h1><p class="lead">The address may have changed. You find all routes and tables on the map.</p><p><a class="go" href="/">Open the map</a></p></div></header>`,
});

/** Writes everything into the folder of the site. With `remember` it also keeps the days of change for the next build. */
export function writePages(site: Site, folder: string, remember: boolean): void {
  const pairs = cityPairs();
  const pages = [
    ...pairs.map((pair) => pairPage(pair, pairs)),
    timesPage(pairs),
    dataCentersPage(),
    cableLinksPage(),
    radioLinksPage(),
    lessonPage(),
  ];
  // The main page counts as changed when its text or its data change, not when its program does.
  const contents: Content[] = [{ at: '', text: mainPage + JSON.stringify(DATA) }];
  for (const page of pages) {
    const html = renderPage(site, page);
    const target = path.join(folder, page.at);
    fs.mkdirSync(target, { recursive: true });
    fs.writeFileSync(path.join(target, 'index.html'), html);
    if (page.csv) fs.writeFileSync(path.join(target, page.csv.file), page.csv.text);
    if (page.picture) fs.copyFileSync(page.picture, path.join(target, 'map.jpg'));
    contents.push({ at: page.at, text: html });
  }
  fs.writeFileSync(path.join(folder, '404.html'), renderPage(site, notFound(site)));
  const changes = findChanges(contents, site.address);
  if (remember) saveChanges(changes);
  fs.writeFileSync(path.join(folder, 'sitemap.xml'), sitemap(contents, changes, site.address));
  fs.writeFileSync(path.join(folder, 'robots.txt'), robots(site.address));
}
