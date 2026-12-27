// How esbuild turns src/ into the scripts and the style of the page. The build and the server for development share this.
import fs from 'node:fs/promises';
import path from 'node:path';
import type { BuildOptions, Plugin } from 'esbuild';
import { keepUnits } from './units.ts';

export const root = path.join(import.meta.dirname, '..');

/** atlas.js starts the page. The two large data files load after the map. */
export const entryPoints = {
  atlas: 'src/main.ts',
  facts: 'src/data/facts.json',
  geo: 'src/data/geo.json',
  style: 'src/style.css',
};

/** Under these names the page finds the data of the two late scripts. */
const LATE: Record<string, string> = { 'facts.json': 'window.FACTS', 'geo.json': 'window.GEO' };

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
  plugins: [read],
} satisfies BuildOptions;
