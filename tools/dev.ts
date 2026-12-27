// Shows src/ in the browser while you work on it. After every change the page loads again by itself.
//   npm run dev
// Only your own computer can reach it. It doesn't show the extra pages: for those, use npm run build and npm run serve.
import fs from 'node:fs/promises';
import * as esbuild from 'esbuild';
import { entryPoints, options } from './bundle.ts';
import { keepUnitsInBody } from './units.ts';

/** esbuild sends a message to this address after every change. */
const RELOAD = `<script>new EventSource('/esbuild').addEventListener('change', () => location.reload())</script>`;

const page: esbuild.Plugin = {
  name: 'page',
  setup(build) {
    build.onLoad({ filter: /index\.html$/ }, async ({ path: file }) => {
      const html = keepUnitsInBody(await fs.readFile(file, 'utf8'));
      return { contents: html.replace('</body>', `${RELOAD}\n</body>`), loader: 'copy' };
    });
  },
};

const context = await esbuild.context({
  ...options,
  entryPoints: { ...entryPoints, index: 'src/index.html' },
  plugins: [page, ...options.plugins],
  sourcemap: true,
  logLevel: 'info',
});
await context.watch();
await context.serve({ servedir: 'src', host: '127.0.0.1' });
