// Makes the data files of the page from research/ and prints what changed.
//   npm run data                          links.json and facts.json
//   npm run data -- --check               changes nothing and fails if a file is not up to date
//   npm run data -- --mask <file>         also fit.json and the share of each cable at sea, after new cables without a known time
//   npm run data -- --satellites          also satellite-times.json, after new cities. It takes a few minutes
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { DETOUR } from '../src/model/routes.ts';
import type { Facts, LinkData } from '../src/types.ts';
import { changedEntries, changedFacts } from './data/changes.ts';
import { packFacts } from './data/facts.ts';
import type { Fit, FitResult, FitTask } from './data/fit.ts';
import { mergeLinks, withShares } from './data/merge.ts';
import { pageNotes } from './data/page-notes.ts';
import { type Research, readResearch } from './data/research.ts';
import { allTimes, oddPairs, type SatelliteTimes } from './data/satellite-times.ts';
import { inThread } from './data/thread.ts';
import { unusedSources } from './data/unused.ts';
import { linePerEntry } from './json.ts';

const { values: options } = parseArgs({
  options: { check: { type: 'boolean' }, mask: { type: 'string' }, satellites: { type: 'boolean' } },
});

const root = path.join(import.meta.dirname, '..');
const fileOf = (name: string) => path.join(root, 'src', 'data', name);
/** The four files are made here, so their shape is known. */
const read = <T>(name: string): T => JSON.parse(fs.readFileSync(fileOf(name), 'utf8'));

/** Most changes that are printed for one file. */
const MOST = 40;
let failed = false;

function say(title: string, lines: string[] = []): void {
  console.log(title);
  for (const line of lines.slice(0, MOST)) console.log(`  ${line}`);
  if (lines.length > MOST) console.log(`  and ${lines.length - MOST} more`);
}

function fail(title: string, lines: string[] = []): void {
  failed = true;
  say(title, lines);
}

/** Writes a file if it is not up to date. With --check it only says so. Returns true if the file was not up to date. */
function save(name: string, value: unknown, changes: string[], depth = 1): boolean {
  const text = `${linePerEntry(value, depth)}\n`;
  if (text === fs.readFileSync(fileOf(name), 'utf8')) {
    say(`${name} is up to date.`);
    return false;
  }
  const what = changes.length ? changes : ['only the order or the spaces'];
  if (options.check) fail(`${name} is not up to date. These entries differ:`, what);
  else {
    fs.writeFileSync(fileOf(name), text);
    say(`${name} has changed:`, what);
  }
  return true;
}

// ---------- the four files

/** Fits the usual detour of cables again and writes the share of each cable at sea. Returns the links. */
async function fitDetour(before: LinkData[], research: Research, mask: string): Promise<LinkData[]> {
  const unconfirmed = [...research.links].filter(([, { route }]) => route.verdict === 'unsourced').map(([id]) => id);
  const task: FitTask = { mask, unconfirmed };
  let links = before;
  // New shares can change which cables count, so the fit runs again until nothing changes. That is mostly the second time.
  for (let round = 1; round <= 5; round++) {
    const { fit, factors, shares, report } = await inThread<FitResult>('./fit.ts', task);
    const next = withShares(links, shares);
    links = next.links;
    const old = read<Fit>('fit.json');
    const newLinks = save('links.json', links, next.changes);
    const newFit = save('fit.json', fit, [`it was ${JSON.stringify(old)}`, `now it's ${JSON.stringify(fit)}`], 0);
    if (options.check || !(newLinks || newFit)) {
      say('The fit of the cables:', report);
      if (factors.sea !== DETOUR.sea || factors.land !== DETOUR.land) {
        fail(`DETOUR in src/model/routes.ts must be ${factors.sea} at sea and ${factors.land} on land.`, [
          'Change it there and run this command again.',
        ]);
      }
      return links;
    }
  }
  fail('The fit of the cables does not settle. Look at the last changes above.');
  return links;
}

async function updateLinks(research: Research): Promise<LinkData[]> {
  const { links, changes } = mergeLinks(read<LinkData[]>('links.json'), research);
  const changed = save('links.json', links, changes);
  if (!options.mask) {
    say('fit.json was left as it is. Only new cables without a known time need it: npm run data -- --mask <file>');
    return links;
  }
  if (changed && options.check) {
    say('fit.json was not checked, because it needs a links.json that is up to date.');
    return links;
  }
  return fitDetour(links, research, options.mask);
}

function updateFacts(links: LinkData[], research: Research): void {
  const notes = pageNotes((name) => research.facts.has(name) || research.extraFacts.has(name));
  const { facts, problems, withoutSource } = packFacts(links, research, notes);
  save('facts.json', facts, changedFacts(read<Facts>('facts.json'), facts), 2);
  if (problems.length) fail('Something is missing:', problems);
  if (withoutSource.length) say(`Notes without a source, only with a remark: ${withoutSource.join(', ')}`);
  const count = [facts.links, facts.fact, facts.air, facts.city].map((table) => Object.keys(table).length);
  say(
    `${facts.src.length} sources for ${count[0]} links, ${count[1]} notes, ${count[2]} rows of the radio list and ${count[3]} cities.`,
  );
}

async function updateSatelliteTimes(): Promise<void> {
  const old = read<SatelliteTimes>('satellite-times.json');
  if (options.satellites) {
    const times = await allTimes();
    save('satellite-times.json', times, changedEntries(old, times));
    return;
  }
  const odd = oddPairs(old);
  if (odd.length) fail('satellite-times.json does not fit the cities. Run "npm run data -- --satellites". Pairs:', odd);
}

const research = readResearch(path.join(root, 'research'));
const links = await updateLinks(research);
updateFacts(links, research);
await updateSatelliteTimes();
const unused = unusedSources();
if (unused.length) say(`Nothing uses these sources in src/data/sources.ts: ${unused.join(', ')}`);
if (failed) process.exitCode = 1;
