// Shows src/ in the browser while you work on it. After every change the page loads again by itself.
//   npm run dev
// Only your own computer can reach it. The addresses are those of the site, such as /how-it-works/.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { ROUTE_PAGES } from '../src/text/pages.ts';
import { entryPoints, options, root } from './bundle.ts';
import type { Page } from './page.ts';

/** esbuild sends a message to this address after every change. */
const RELOAD = `<script>new EventSource('/esbuild').addEventListener('change', () => location.reload())</script>`;

/** Everything in src/ that tools/page.ts writes into the pages. */
function partsOfPages(): string[] {
  const src = path.join(root, 'src');
  const files = fs.readdirSync(src, { recursive: true, encoding: 'utf8' });
  return files
    .filter((file) => /^(?:text|model|data)[\\/]|\.svg$|\.html$|^stills\b/.test(file))
    .map((file) => path.join(src, file));
}

/** Node keeps the modules that it has read, so each new version of the pages comes from a new process. */
const makePages = (): Page[] =>
  JSON.parse(execFileSync(process.execPath, ['tools/page.ts'], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }));

/** The name of a page for esbuild: page:how-it-works/index.html. */
const NAME = 'page:';
const pages: esbuild.Plugin = {
  name: 'pages',
  setup(build) {
    let made: Page[] = [];
    build.onStart(() => {
      made = makePages();
    });
    build.onResolve({ filter: /^page:/ }, ({ path: name }) => ({ path: name.slice(NAME.length), namespace: 'page' }));
    build.onLoad({ filter: /.*/, namespace: 'page' }, ({ path: file }) => {
      const page = made.find(({ at }) => path.posix.join(at, 'index.html') === file);
      return {
        contents: page?.html.replace('</body>', `${RELOAD}\n</body>`),
        loader: 'copy',
        watchFiles: partsOfPages(),
      };
    });
  },
};

const folders = ['', 'how-it-works/', ...[...ROUTE_PAGES.keys()].map((name) => `${name}/`)];
const context = await esbuild.context({
  ...options,
  entryPoints: {
    ...entryPoints,
    ...Object.fromEntries(folders.map((folder) => [`${folder}index`, `${NAME}${folder}index.html`])),
  },
  plugins: [pages, ...options.plugins],
  sourcemap: true,
  logLevel: 'info',
});
await context.watch();
await context.serve({ servedir: 'src', host: '127.0.0.1' });
