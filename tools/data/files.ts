// The four data files that npm run data makes.
import fs from 'node:fs';
import path from 'node:path';
import type { Facts, LinkData } from '../../src/types.ts';
import { linePerEntry } from '../json.ts';
import type { Fit } from './fit.ts';
import type { SatelliteTimes } from './satellite-times.ts';

const ROOT = path.join(import.meta.dirname, '..', '..');
export const RESEARCH = path.join(ROOT, 'research');

export interface DataFiles {
  'links.json': LinkData[];
  'facts.json': Facts;
  'fit.json': Fit;
  'satellite-times.json': SatelliteTimes;
}

/** Down to this depth every entry has a line of its own. */
const DEPTH: Record<keyof DataFiles, number> = {
  'links.json': 1,
  'facts.json': 2,
  'fit.json': 0,
  'satellite-times.json': 1,
};

const pathOf = (name: keyof DataFiles): string => path.join(ROOT, 'src', 'data', name);

export const textOf = (name: keyof DataFiles): string => fs.readFileSync(pathOf(name), 'utf8');

/** Only this command writes the files, so their shape is known. */
export const read = <Name extends keyof DataFiles>(name: Name): DataFiles[Name] => JSON.parse(textOf(name));

/** The text of a file with new content. */
export const asText = <Name extends keyof DataFiles>(name: Name, content: DataFiles[Name]): string =>
  `${linePerEntry(content, DEPTH[name])}\n`;

export const write = (name: keyof DataFiles, text: string): void => fs.writeFileSync(pathOf(name), text);
