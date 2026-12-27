// Shows src/ in the browser while you work on it. After every change the page loads again by itself.
//   npm run dev
// Only your own computer can reach it. The deck is at /how-it-works/, as on the site.
import path from 'node:path';
import * as esbuild from 'esbuild';
import { entryPoints, options } from './bundle.ts';
import { type PageFile, readPage } from './page.ts';

/** esbuild sends a message to this address after every change. */
const RELOAD = `<script>new EventSource('/esbuild').addEventListener('change', () => location.reload())</script>`;

const page: esbuild.Plugin = {
  name: 'page',
  setup(build) {
    build.onLoad({ filter: /\.html$/ }, ({ path: file }) => {
      const html = readPage(path.basename(file) as PageFile);
      return { contents: html.replace('</body>', `${RELOAD}\n</body>`), loader: 'copy' };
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
