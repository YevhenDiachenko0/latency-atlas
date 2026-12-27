// How esbuild turns src/ into the scripts and styles of the two pages. The build and the server for development share this.
import fs from 'node:fs/promises';
import path from 'node:path';
import type { BuildOptions, Plugin } from 'esbuild';
import { keepUnits } from './units.ts';

export const root = path.join(import.meta.dirname, '..');

/** map.js starts the map and deck.js the deck. The two large data files load after them. */
export const entryPoints = {
  map: 'src/main.ts',
  deck: 'src/deck.ts',
  facts: 'src/data/facts.json',
  geo: 'src/map/late-lines.ts',
  'style/base': 'src/style/base.css',
  'style/map': 'src/style/map.css',
  'style/deck': 'src/style/deck.css',
};

/** The sources become a script of their own, and the page finds them under this name. */
const LATE: Record<string, string> = { 'facts.json': 'window.FACTS' };

/** Reads the source files. A number and its unit get a no-break space on the way. */
const read: Plugin = {
  name: 'read',
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/].*\.(ts|json)$/ }, async ({ path: file }) => {
      const contents = keepUnits(await fs.readFile(file, 'utf8'));
      const variable = LATE[path.basename(file)];
      if (variable) return { contents: `${variable} = ${contents}`, loader: 'js' };
      return { contents, loader: file.endsWith('.json') ? 'json' : 'ts' };
    });
  },
};

export const options = {
  absWorkingDir: root,
  entryPoints,
  outdir: 'src',
  // Nothing is written into src/: the build and the server take the results from memory.
  write: false,
  allowOverwrite: true,
  bundle: true,
  format: 'iife',
  charset: 'utf8',
  /** Browsers that the page supports. */
  target: ['es2022', 'safari16'],
  // Such a picture becomes a part of the script.
  loader: { '.webp': 'dataurl' },
  plugins: [read],
} satisfies BuildOptions;
