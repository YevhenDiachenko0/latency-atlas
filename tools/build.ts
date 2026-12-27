// Builds site/ (small files that load step by step) and latency-atlas-offline.html (everything in one file).
//   npm run build
//   SITE=https://example.org NAME="Another name" npm run build
// With SITE, the public address, it also writes the files and addresses that search engines need.
// NAME gives the site another name.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { escapeHtml } from '../src/text/format.ts';
import { ROUTE_PAGES } from '../src/text/pages.ts';
import { entryPoints, options, root } from './bundle.ts';
import { lostPage, readPages } from './page.ts';
import { privateText } from './private.ts';
import { findChanges, publicPage, redirects, robots, sitemap } from './search.ts';

export interface BuildTarget {
  /** Folder for the files of the site. The build empties it first. */
  folder: string;
  offlineFile: string;
  /** Public address, such as https://example.org. Without it there are no files for search engines. */
  site?: string;
  /** Another name for the site. */
  name?: string;
}

const source = (file: string): string => path.join(root, 'src', file);

/** Scripts and styles by their name in entryPoints, as small as possible. */
type Bundle = Record<string, string>;
async function bundle(): Promise<Bundle> {
  const result = await esbuild.build({
    ...options,
    entryPoints: { ...entryPoints, offline: 'src/offline.ts' },
    minify: true,
  });
  const folder = path.join(root, options.outdir);
  return Object.fromEntries(result.outputFiles.map((file) => [path.relative(folder, file.path), file.text.trim()]));
}

const OWN_NAME = 'Markets in Milliseconds';

function publicAddress(site = ''): string {
  const address = site.replace(/\/+$/, '');
  if (address && !/^https?:\/\/[^/]+$/.test(address)) throw new Error('SITE must look like https://example.org');
  return address;
}

const inStyle = (css: string): string => `<style>${css}</style>`;
const inScript = (code: string): string => `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`;

/** Links to the styles of a page, all in a row. */
const STYLES = /(?:<link rel="stylesheet" href="\/style\/\w+\.css">\n?)+/;
/** The script of a page at its end. */
const SCRIPT = /<script src="\/(map|deck)\.js"><\/script>/;

/** The names of scripts and pictures on the public site: map.js is there as map.1a2b3c4d.js. The part in the middle is a hash of the contents. */
type PublicNames = Record<string, string>;
/** Gives the files their public names. */
function renameFiles(folder: string, files: string[]): PublicNames {
  const names: PublicNames = {};
  for (const file of files) {
    const from = path.join(folder, file);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(from)).digest('hex').slice(0, 8);
    names[file] = file.replace('.', `.${hash}.`);
    fs.renameSync(from, path.join(folder, names[file]));
  }
  return names;
}
/** Browsers keep these files for a year and don't ask for them again. A file that changes gets another name. */
const longCaching = (names: PublicNames): string =>
  Object.values(names)
    .map((name) => `/${name}\n  Cache-Control: public, max-age=31556952, immutable\n`)
    .join('');
/** Writes the public names into the page, and tells its script those of the files that load later. */
function usePublicNames(html: string, names: PublicNames): string {
  return html
    .replace(
      /((?:(?:src|href)=|fetch\()"\/)([\w-]+\.(?:js|webp))(?=")/g,
      (_, start, file) => `${start}${names[file] ?? file}`,
    )
    .replace(/<script src=/, (tag) => `${inScript(`window.NAMES=${JSON.stringify(names)}`)}\n${tag}`);
}

/** Asks for a script a second time. Without it the map can't start, and says so. */
const ASK_AGAIN = [
  "const s=document.createElement('script')",
  's.src=this.src',
  "s.onerror=()=>{const p=document.getElementById('load');if(p){p.className='seen';p.textContent='The map didn’t load. Please load the page again.'}}",
  'document.head.append(s)',
].join(';');
/**
 * The map waits for these pictures, so the page asks for them while its script is still on the way. src/ui/load.ts takes the answers.
 * A preload link would be simpler, but Safari doesn't use it for a picture that a script fetches, and loads the picture twice.
 */
const EARLY = ['sdf-s', 'elev-s', 'night-s'].map((name) => `"${name}":fetch("/${name}.webp",{priority:"low"})`).join();
/** Puts the styles into the page, so that it needs only one more file to start. If that file gets lost on the way, the page asks for it again. */
function finish(html: string, files: Bundle): string {
  const styles = [...(STYLES.exec(html)?.[0].matchAll(/style\/\w+\.css/g) ?? [])].map(([file]) => files[file]);
  if (!styles.length) throw new Error('A page has lost its styles');
  const [, name] = SCRIPT.exec(html) ?? [];
  const early = name ? `<link rel="preload" href="/${name}.js" as="script">\n` : '';
  const pictures = name === 'map' ? `${inScript(`window.EARLY={${EARLY}}`)}\n` : '';
  return html
    .replace(STYLES, () => `${inStyle(styles.join(''))}\n${early}`)
    .replace(SCRIPT, `${pictures}<script src="/$1.js" onerror="${ASK_AGAIN}"></script>`);
}

/** The map and the deck in one file. It needs no preview and no preloading, and it carries its pictures as text. */
function offlinePage(map: string, deck: string, files: Bundle, pictures: string[]): string {
  const packed = pictures.map((file) => {
    const data = fs.readFileSync(source(file)).toString('base64');
    return [path.basename(file, '.webp'), `data:image/webp;base64,${data}`];
  });
  const scripts = [
    `window.ATLAS=${JSON.stringify(Object.fromEntries(packed))}`,
    files['geo.js'],
    files['facts.js'],
    `window.PAGES={map(){${files['map.js']}},deck(){${files['deck.js']}}}`,
    files['offline.js'],
  ];
  const styles = ['base', 'map', 'deck'].map((name) => files[`style/${name}.css`]);
  const deckPart = /<main id="deck">[\s\S]*<\/main>\n/.exec(deck)?.[0];
  if (!deckPart) throw new Error('src/deck.html has lost its main part');
  return map
    .replace('</main>\n', (end) => end + deckPart)
    .replace(/<script>[\s\S]*?<\/script>\n/, '')
    .replace(/<link rel="preload"[^>]*>\n/g, '')
    .replace(/<meta (property="og:|name="twitter:)[^>]*>\n/g, '')
    .replace(/href="\/(?:[\w-]+\/)?#/g, 'href="#')
    .replaceAll('href="/"', 'href="#hero"')
    .replaceAll('href="/how-it-works/"', 'href="#story"')
    .replace(/href="\/([\w-]+)\/"/g, (_, name: string) => `href="#${ROUTE_PAGES.get(name)}"`)
    .replace(STYLES, () => inStyle(styles.join('')))
    .replace(SCRIPT, () => scripts.map(inScript).join('\n'));
}

/** No private text may leave this computer. If there is any, everything that was made is deleted again. */
function stopAtPrivateText(folder: string, offlineFile: string): void {
  const made = fs.readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => path.join(folder, file));
  for (const file of [...made, offlineFile]) {
    if (!/\.(html|js|json|xml|txt)$/.test(file)) continue;
    const found = privateText(fs.readFileSync(file, 'utf8'), ['localhost', '127.0.0.1']);
    if (!found) continue;
    fs.rmSync(folder, { recursive: true, force: true });
    fs.rmSync(offlineFile, { force: true });
    throw new Error(`Private text in ${path.basename(file)}, nothing was built: ${found.slice(0, 3).join(' | ')}`);
  }
}

/** Writes the folder of the site and the offline file. */
export async function buildSite({ folder, offlineFile, site, name }: BuildTarget): Promise<void> {
  const address = publicAddress(site);
  const siteName = name?.trim() || OWN_NAME;
  const rename = (html: string): string => html.replaceAll(OWN_NAME, () => escapeHtml(siteName));
  const pages = readPages().map(({ at, html }) => ({ at, html: rename(html) }));
  const [map, deck] = pages;
  const files = await bundle();
  const pictures = fs.readdirSync(source('')).filter((file) => file.endsWith('.webp'));

  fs.rmSync(folder, { recursive: true, force: true });
  const write = (file: string, text: string): void => {
    const target = path.join(folder, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  };
  const scripts = ['map.js', 'deck.js', 'facts.js', 'geo.js'];
  for (const file of scripts) write(file, files[file]);
  for (const file of [...pictures, 'preview.jpg']) fs.copyFileSync(source(file), path.join(folder, file));
  const names = address ? renameFiles(folder, [...scripts, ...pictures]) : {};
  for (const page of pages) {
    const html = address
      ? usePublicNames(finish(publicPage({ address, name: siteName }, page), files), names)
      : finish(page.html, files);
    write(path.join(page.at, 'index.html'), html);
  }
  if (address) {
    const changes = findChanges(pages);
    write('404.html', finish(rename(lostPage()), files));
    write('sitemap.xml', sitemap(address, pages, changes));
    write('changed.json', JSON.stringify(changes));
    write('robots.txt', robots(address));
    write('_redirects', redirects());
    write('_headers', longCaching(names));
    fs.copyFileSync(source('icon-192.png'), path.join(folder, 'icon-192.png'));
  }
  fs.writeFileSync(offlineFile, offlinePage(map.html, deck.html, files, pictures));
  stopAtPrivateText(folder, offlineFile);
}

if (import.meta.main) {
  const folder = path.join(root, 'site');
  const offlineFile = path.join(root, 'latency-atlas-offline.html');
  await buildSite({ folder, offlineFile, site: process.env.SITE, name: process.env.NAME });
  const kilobytes = (file: string): number => Math.round(fs.statSync(file).size / 1024);
  const scripts = fs
    .readdirSync(folder)
    .filter((file) => /^(map|deck)\b.*\.js$/.test(file))
    .map((file) => `${file} has ${kilobytes(path.join(folder, file))} KB`);
  console.log(`site/ is ready: ${scripts.join(', ')}`);
  console.log(`latency-atlas-offline.html is ready: ${kilobytes(offlineFile)} KB`);
}
