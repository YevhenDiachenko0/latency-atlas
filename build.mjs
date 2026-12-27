// Builds site/ (small files, loaded step by step) and latency-atlas-offline.html (everything in one file).
// Usage: npm ci, then npm run build. Without esbuild the scripts are joined but not minified.
// With the public address of the site in front it also writes the extra pages, the sitemap and the addresses that search engines need: SITE=https://example.org npm run build. NAME="Another name" changes the name of the site.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { privateText } from './tools/private.mjs'; import { pages, links } from './tools/pages.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), src = f => path.join(here, 'src', f), out = f => path.join(here, 'site', f), esbuild = await import('esbuild').catch(() => null);
if (!esbuild) console.log('esbuild is missing, so the files stay large. Run npm ci first.');
// A number and its unit never stand on two lines: the space between them becomes a no-break space (only texts have a digit, a space and a unit).
const UNIT = /(\d) (?=(?:ms|µs|ns|km|km²|m|mm|cm|GHz|MHz|kHz|THz|dB|°[CF]|[kMGT]?bit\/s|bits?|bytes?|kilobytes?|megabytes?|gigabits?|million|billion|trillion|(?:milli|micro|nano)?seconds?|minutes?|hours?|days?|years?|times|satellites|cities|links|towers)(?![\p{L}\p{N}]))/gu, nb = s => s.replace(UNIT, '$1\u00a0');
const read = f => { const t = fs.readFileSync(src(f), 'utf8'); return /\.js$/.test(f) && f !== 'geo.js' ? nb(t) : f === 'index.html' ? t.replace(/<body[\s\S]*/, nb) : t; }, b64 = f => fs.readFileSync(src(f)).toString('base64');
const small = (code, loader) => esbuild ? esbuild.transformSync(code, { minify: true, loader, target: ['es2022', 'safari16'], charset: 'utf8' }).code.trim() : code;
const JS = ['data.js','links.js','earth.js', 'routes.js', 'satms.js', 'sat.js', 'lists.js', 'learn.js', 'app.js'], js = small('(() => {\n' + JS.map(read).join('\n') + '\n})();', 'js'), css = small(read('style.css'), 'css');
const tags = /<script src="data\.js"><\/script>.*<script src="app\.js"><\/script>/, link = '<link rel="stylesheet" href="style.css">', SITE = (process.env.SITE || '').replace(/\/+$/, '');
if (SITE && !/^https?:\/\/[^/]+$/.test(SITE)) throw Error('SITE must look like https://example.org');
const page = read('index.html'), OWN = /<title>([^<:]+)/.exec(page)[1].trim(), NAME = (process.env.NAME || OWN).trim(), raw = page.replaceAll(OWN, () => NAME.replace(/&/g, '&amp;').replace(/</g, '&lt;')), MORE = '<!-- more pages -->\n'; // NAME="Another name" npm run build gives the site another name
 if (!raw.includes(MORE)) throw Error('index.html lost the place for more pages');
let html = raw.replace(MORE, ''), web = !SITE ? html : raw.replace(/<meta name="claude:search"[^>]*>\n/, '').replace('content="preview.jpg"', `content="${SITE}/preview.jpg"`).replace('<meta property="og:type"', `<link rel="canonical" href="${SITE}/">\n<meta property="og:url" content="${SITE}/">\n<meta property="og:site_name" content="${NAME}">\n<meta property="og:type"`)
  .replace(/<link rel="icon"[^>]*>/, m => `${m}\n<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">\n<link rel="apple-touch-icon" href="/icon-192.png">\n<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: NAME, url: SITE + '/' })}</script>`).replace(MORE, () => links({ SITE }));
if (!tags.test(html) || !html.includes(link)) throw Error('index.html changed shape');
fs.rmSync(out(''), { recursive: true, force: true }); fs.mkdirSync(out(''));
fs.writeFileSync(out('index.html'), web.replace(link, () => `<style>${css}</style>\n<link rel="preload" href="atlas.js" as="script">`).replace(tags, () => `<script src="atlas.js" onerror="const s=document.createElement('script');s.src='atlas.js?again';document.head.append(s)"></script>`));
fs.writeFileSync(out('atlas.js'), js); for (const f of ['geo.js', 'facts.js']) fs.writeFileSync(out(f), read(f).replace(/^\/\/.*\n/, ''));
const pics = fs.readdirSync(src('')).filter(f => f.endsWith('.webp')); for (const f of [...pics, 'preview.jpg']) fs.copyFileSync(src(f), out(f));
if (SITE) { const n = pages({ SITE, NAME, out: out(''), nb }).made.length; fs.copyFileSync(src('icon-192.png'), out('icon-192.png')); console.log(n + ' extra pages'); }
const safe = s => s.replace(/<\/script/gi, '<\\/script'), pack = 'window.ATLAS=' + JSON.stringify(Object.fromEntries(pics.map(f => [f.replace('.webp', ''), 'data:image/webp;base64,' + b64(f)])));
fs.writeFileSync(path.join(here, 'latency-atlas-offline.html'), html.replace(/<link rel="preload"[^>]*>\n/g, '').replace(/<meta (property="og:|name="twitter:)[^>]*>\n/g, '').replace(link, () => `<style>${css}</style>`).replace(tags, () => `<script>${pack}</script>\n<script>${safe(read('geo.js'))}</script>\n<script>${safe(read('facts.js'))}</script>\n<script>${safe(js)}</script>`));
let first = 0; for (const f of fs.readdirSync(out(''))) { const n = fs.statSync(out(f)).size; if (!/-l\.webp|geo\.js|facts\.js|preview/.test(f)) first += n; console.log(f.padEnd(22), (n / 1024).toFixed(0) + ' KB'); }
console.log('needed before the map appears:', (first / 1024).toFixed(0) + ' KB', '| offline file:', (fs.statSync(path.join(here, 'latency-atlas-offline.html')).size / 1048576).toFixed(2) + ' MB');
// Last check: no private text may leave this folder (tools/private.mjs). If there is any, everything that was made is deleted again.
const offline = path.join(here, 'latency-atlas-offline.html'), all = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? all(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of [...all(out('')), offline]) if (/\.(?:html|js|csv|xml|txt)$/.test(f)) {
  const hit = privateText(fs.readFileSync(f, 'utf8'), ['localhost', '127.0.0.1']);
  if (hit) { fs.rmSync(out(''), { recursive: true, force: true }); fs.rmSync(offline, { force: true }); throw Error(`Private text in ${path.basename(f)}, nothing was built: ${hit.slice(0, 3).join(' | ')}`); }
}
console.log('no private text found');
