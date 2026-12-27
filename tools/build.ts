// Builds site/ (small files that load step by step) and latency-atlas-offline.html (everything in one file).
//   npm run build
//   SITE=https://example.org NAME="Another name" npm run build    also writes the extra pages, the sitemap and the addresses that search engines need
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { privateText } from './private.ts';
import { keepUnits } from './units.ts';

const root = path.join(import.meta.dirname, '..');
const source = (file: string) => path.join(root, 'src', file);
const read = (file: string) => fs.readFileSync(source(file), 'utf8');

/** Browsers that the page supports. */
const BROWSERS = ['es2022', 'safari16'];
const STYLE = '<link rel="stylesheet" href="style.css">';
const SCRIPT = '<script src="atlas.js"></script>';
const PICTURES = fs.readdirSync(source('')).filter((file) => file.endsWith('.webp'));

/** Joins all modules into one script. A number and its unit get a no-break space on the way. */
async function bundle(): Promise<string> {
  const units: esbuild.Plugin = {
    name: 'units',
    setup(build) {
      build.onLoad({ filter: /src\/.*\.(ts|json)$/ }, async ({ path: file }) => ({
        contents: keepUnits(await fs.promises.readFile(file, 'utf8')),
        loader: file.endsWith('.json') ? 'json' : 'ts',
      }));
    },
  };
  const result = await esbuild.build({
    entryPoints: [source('main.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    charset: 'utf8',
    target: BROWSERS,
    write: false,
    plugins: [units],
  });
  return result.outputFiles[0].text.trim();
}

export interface BuildOptions {
  /** Where the page goes. The folder is made anew. */
  folder: string;
  /** The page as one file. */
  offlineFile: string;
  /** Public address and name of the page. */
  site?: string;
  name?: string;
}

/** Builds the page into a folder, and once more into a single file that works without a network. */
export async function buildSite({ folder, offlineFile }: BuildOptions): Promise<void> {
  const target = (file: string) => path.join(folder, file);
  const script = await bundle();
  const style = esbuild
    .transformSync(read('style.css'), { loader: 'css', minify: true, target: BROWSERS, charset: 'utf8' })
    .code.trim();
  const page = read('index.html')
    .replace(/<body[\s\S]*/, keepUnits)
    .replace('<!-- more pages -->\n', '');
  if (!page.includes(STYLE) || !page.includes(SCRIPT)) throw new Error('index.html lost its style or script tag');

  fs.rmSync(target(''), { recursive: true, force: true });
  fs.mkdirSync(target(''), { recursive: true });
  const retry = `<script src="atlas.js" onerror="const s=document.createElement('script');s.src='atlas.js?again';document.head.append(s)"></script>`;
  fs.writeFileSync(
    target('index.html'),
    page
      .replace(STYLE, () => `<style>${style}</style>\n<link rel="preload" href="atlas.js" as="script">`)
      .replace(SCRIPT, () => retry),
  );
  fs.writeFileSync(target('atlas.js'), script);
  const late = {
    'geo.js': `window.GEO=${JSON.stringify(JSON.parse(read('data/geo.json')))};`,
    'facts.js': `window.FACTS=${keepUnits(JSON.stringify(JSON.parse(read('data/facts.json'))))};`,
  };
  for (const [file, code] of Object.entries(late)) fs.writeFileSync(target(file), code);
  for (const file of [...PICTURES, 'preview.jpg']) fs.copyFileSync(source(file), target(file));

  const inScript = (code: string) => `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`;
  const pictures = Object.fromEntries(
    PICTURES.map((file) => [
      file.replace('.webp', ''),
      `data:image/webp;base64,${fs.readFileSync(source(file)).toString('base64')}`,
    ]),
  );
  const offline = page
    .replace(/<link rel="preload"[^>]*>\n/g, '')
    .replace(/<meta (property="og:|name="twitter:)[^>]*>\n/g, '')
    .replace(STYLE, () => `<style>${style}</style>`)
    .replace(SCRIPT, () =>
      [`window.ATLAS=${JSON.stringify(pictures)}`, late['geo.js'], late['facts.js'], script].map(inScript).join('\n'),
    );
  fs.writeFileSync(offlineFile, offline);

  // Last check: no private text may leave this folder. If there is any, everything that was made is deleted again.
  for (const file of [...fs.readdirSync(target('')).map(target), offlineFile]) {
    if (!/\.(html|js)$/.test(file)) continue;
    const found = privateText(fs.readFileSync(file, 'utf8'), ['localhost', '127.0.0.1']);
    if (!found) continue;
    fs.rmSync(target(''), { recursive: true, force: true });
    fs.rmSync(offlineFile, { force: true });
    throw new Error(`Private text in ${path.basename(file)}, nothing was built: ${found.slice(0, 3).join(' | ')}`);
  }
  console.log(`site/ and the offline file are ready. The page's script has ${Math.round(script.length / 1024)} KB.`);
}

if (import.meta.main)
  await buildSite({ folder: path.join(root, 'site'), offlineFile: path.join(root, 'latency-atlas-offline.html') });
