// Builds site/ (small files that load step by step) and latency-atlas-offline.html (everything in one file).
//   npm run build
//   SITE=https://example.org NAME="Another name" npm run build
// With SITE, the public address, it also writes the extra pages, the sitemap and the addresses that search engines need.
// NAME gives the site another name.
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { escapeHtml } from '../src/text/format.ts';
import { entryPoints, options, root } from './bundle.ts';
import { MORE_PAGES, publicHome } from './pages/home.ts';
import { writePages } from './pages/index.ts';
import { privateText } from './private.ts';
import { keepUnitsInBody } from './units.ts';

export interface BuildTarget {
  /** Folder for the files of the site. The build empties it first. */
  folder: string;
  offlineFile: string;
  /** Public address, such as https://example.org. Without it there are no extra pages. */
  site?: string;
  /** Another name for the site. */
  name?: string;
  /** Keep the day of the last change of each page in pages/changed.json. Tests leave it out, so that they change nothing. */
  remember?: boolean;
}

const source = (file: string): string => path.join(root, 'src', file);

const STYLE = '<link rel="stylesheet" href="style.css">';
const SCRIPT = '<script src="atlas.js"></script>';
/** A lost connection must not stop the page, so the script gets a second chance. */
const SCRIPT_WITH_RETRY = `<script src="atlas.js" onerror="const s=document.createElement('script');s.src='atlas.js?again';document.head.append(s)"></script>`;

/** Scripts and styles by the name of their file, as small as possible. */
async function bundle(): Promise<Record<string, string>> {
  const result = await esbuild.build({
    ...options,
    entryPoints: { ...entryPoints, page: 'src/page.css' },
    minify: true,
  });
  return Object.fromEntries(result.outputFiles.map((file) => [path.basename(file.path), file.text.trim()]));
}

/** The main page, with another name if there is one. */
function readMainPage(name?: string): { html: string; siteName: string } {
  const html = keepUnitsInBody(fs.readFileSync(source('index.html'), 'utf8'));
  for (const part of [STYLE, SCRIPT, MORE_PAGES])
    if (!html.includes(part)) throw new Error(`src/index.html lost ${part.trim()}`);
  const ownName = /<title>([^<:]+)/.exec(html)?.[1].trim();
  if (!ownName) throw new Error('src/index.html has no title');
  const siteName = name?.trim() || ownName;
  return { html: html.replaceAll(ownName, () => escapeHtml(siteName)), siteName };
}

function publicAddress(site = ''): string {
  const address = site.replace(/\/+$/, '');
  if (address && !/^https?:\/\/[^/]+$/.test(address)) throw new Error('SITE must look like https://example.org');
  return address;
}

const inScript = (code: string): string => `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`;

/** The whole atlas in one file. It needs no preview and no preloading, and it carries its pictures as text. */
function offlinePage(html: string, files: Record<string, string>, pictures: string[]): string {
  const packed = pictures.map((file) => {
    const data = fs.readFileSync(source(file)).toString('base64');
    return [path.basename(file, '.webp'), `data:image/webp;base64,${data}`];
  });
  const scripts = [
    `window.ATLAS=${JSON.stringify(Object.fromEntries(packed))}`,
    files['geo.js'],
    files['facts.js'],
    files['atlas.js'],
  ];
  return html
    .replace(MORE_PAGES, '')
    .replace(/<link rel="preload"[^>]*>\n/g, '')
    .replace(/<meta (property="og:|name="twitter:)[^>]*>\n/g, '')
    .replace(STYLE, () => `<style>${files['style.css']}</style>`)
    .replace(SCRIPT, () => scripts.map(inScript).join('\n'));
}

/** No private text may leave this computer. If there is any, everything that was made is deleted again. */
function stopAtPrivateText(folder: string, offlineFile: string): void {
  const made = fs.readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => path.join(folder, file));
  for (const file of [...made, offlineFile]) {
    if (!/\.(html|js|csv|xml|txt)$/.test(file)) continue;
    const found = privateText(fs.readFileSync(file, 'utf8'), ['localhost', '127.0.0.1']);
    if (!found) continue;
    fs.rmSync(folder, { recursive: true, force: true });
    fs.rmSync(offlineFile, { force: true });
    throw new Error(`Private text in ${path.basename(file)}, nothing was built: ${found.slice(0, 3).join(' | ')}`);
  }
}

/** Writes the folder of the site and the offline file. */
export async function buildSite({ folder, offlineFile, site, name, remember = false }: BuildTarget): Promise<void> {
  const address = publicAddress(site);
  const { html, siteName } = readMainPage(name);
  const files = await bundle();
  const pictures = fs.readdirSync(source('')).filter((file) => file.endsWith('.webp'));
  const target = (file: string): string => path.join(folder, file);

  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  for (const file of ['atlas.js', 'facts.js', 'geo.js']) fs.writeFileSync(target(file), files[file]);
  for (const file of [...pictures, 'preview.jpg']) fs.copyFileSync(source(file), target(file));
  let home = html;
  if (address) {
    const about = { address, name: siteName, style: files['page.css'] };
    home = publicHome(html, about);
    writePages(about, folder, remember);
    fs.copyFileSync(source('icon-192.png'), target('icon-192.png'));
  }
  home = home
    .replace(MORE_PAGES, '')
    .replace(STYLE, () => `<style>${files['style.css']}</style>\n<link rel="preload" href="atlas.js" as="script">`)
    .replace(SCRIPT, () => SCRIPT_WITH_RETRY);
  fs.writeFileSync(target('index.html'), home);
  fs.writeFileSync(offlineFile, offlinePage(html, files, pictures));
  stopAtPrivateText(folder, offlineFile);
}

if (import.meta.main) {
  const folder = path.join(root, 'site');
  const offlineFile = path.join(root, 'latency-atlas-offline.html');
  await buildSite({ folder, offlineFile, site: process.env.SITE, name: process.env.NAME, remember: true });
  const kilobytes = (file: string): number => Math.round(fs.statSync(file).size / 1024);
  const pages = fs.readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
  console.log(`site/ is ready: ${pages.length} pages, atlas.js has ${kilobytes(path.join(folder, 'atlas.js'))} KB`);
  console.log(`latency-atlas-offline.html is ready: ${kilobytes(offlineFile)} KB`);
}
