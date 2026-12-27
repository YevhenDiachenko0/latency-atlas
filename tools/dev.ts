// Shows src/ in the browser while you work on it. After every change the page loads again by itself.
//   npm run dev
// Only your own computer can reach it. The deck is at /how-it-works/, as on the site.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import { entryPoints, options, root } from './bundle.ts';

/** esbuild sends a message to this address after every change. */
const RELOAD = `<script>new EventSource('/esbuild').addEventListener('change', () => location.reload())</script>`;

/** Everything in src/ that tools/page.ts writes into the pages. */
function partsOfPages(): string[] {
  const src = path.join(root, 'src');
  const files = fs.readdirSync(src, { recursive: true, encoding: 'utf8' });
  return files
    .filter((file) => /^(?:text|model|data)[\\/]|\.svg$|\.html$|^still\.webp$/.test(file))
    .map((file) => path.join(src, file));
}

/** Node keeps the modules that it has read, so each new version of a page comes from a new process. */
const makePage = (name: string): string =>
  execFileSync(process.execPath, ['tools/page.ts', name], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 });

const page: esbuild.Plugin = {
  name: 'page',
  setup(build) {
    build.onLoad({ filter: /\.html$/ }, ({ path: file }) => {
      const html = makePage(path.basename(file));
      return {
        contents: html.replace('</body>', `${RELOAD}\n</body>`),
        loader: 'copy',
        watchFiles: partsOfPages(),
      };
    });
  },
};

const context = await esbuild.context({
  ...options,
  entryPoints: { ...entryPoints, index: 'src/index.html', 'how-it-works/index': 'src/deck.html' },
  plugins: [page, ...options.plugins],
  sourcemap: true,
  logLevel: 'info',
});
await context.watch();
await context.serve({ servedir: 'src', host: '127.0.0.1' });
