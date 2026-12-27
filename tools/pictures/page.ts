// What the makers of the pictures share: the page in one file, the moment that it shows, and the folder for the results.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as nap } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { buildSite } from '../build.ts';
import type { Tab } from './chrome.ts';

export const root = path.join(import.meta.dirname, '../..');
/** OUT=/some/folder keeps the pictures away from those of the project, for a try. */
const out = process.env.OUT ? path.resolve(process.env.OUT) : root;

/** December 27, 2026, 07:20 UTC. Day and night lie the same way in all pictures: New York is dark, and the sun rises in London. */
export const MOMENT = Date.UTC(2026, 11, 27, 7, 20);

/** Place for a finished picture, such as docs/race.gif. */
export function resultFile(name: string): string {
  const file = path.join(out, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return file;
}

/** Builds the page into a folder of its own and gives its address to the work. The folder is gone afterwards. */
export async function withPage(work: (address: string, folder: string) => Promise<void>): Promise<void> {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-pictures-'));
  try {
    const offlineFile = path.join(folder, 'atlas.html');
    await buildSite({ folder: path.join(folder, 'site'), offlineFile });
    await work(pathToFileURL(offlineFile).href, folder);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

/** The sharp pictures of the Earth load one after the other. If the page has asked for nothing new for two seconds, all of them are there. */
export async function untilSharp(tab: Tab): Promise<void> {
  let asked = -1;
  while (tab.requests.length !== asked) {
    asked = tab.requests.length;
    await nap(2000);
  }
}

/** Runs ffmpeg, which must be installed. It prints only errors. */
export function ffmpeg(...options: string[]): void {
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...options], { stdio: 'inherit' });
}

/** One line about a finished picture. */
export function report(file: string): void {
  const kilobytes = Math.round(fs.statSync(file).size / 1024);
  console.log(`${file}, ${kilobytes.toLocaleString('en-US')} KB`);
}
