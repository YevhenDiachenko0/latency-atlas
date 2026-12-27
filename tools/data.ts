// Makes the data files of the page from research/ and prints what changed.
//   npm run data                          links.json and facts.json
//   npm run data -- --check               changes nothing and fails if a file is not up to date
//   npm run data -- --mask <file>         also fit.json and the share of each cable at sea, after new cables. See data/fit.ts
//   npm run data -- --satellites          also satellite-times.json, after new cities. It takes some minutes
import { parseArgs } from 'node:util';
import { DETOUR } from '../src/model/routes.ts';
import type { LinkData } from '../src/types.ts';
import { changedEntries, changedFacts } from './data/changes.ts';
import { packFacts } from './data/facts.ts';
import { asText, type DataFiles, RESEARCH, read, textOf, write } from './data/files.ts';
import type { FitResult, FitTask } from './data/fit.ts';
import { mergeLinks, withShares } from './data/merge.ts';
import { type Research, readResearch } from './data/research.ts';
import { allTimes, oddPairs } from './data/satellite-times.ts';
import { inThread } from './data/thread.ts';
import { unusedSources } from './data/unused.ts';

const { values: options } = parseArgs({
  options: { check: { type: 'boolean' }, mask: { type: 'string' }, satellites: { type: 'boolean' } },
});

/** Most changes that are printed for one file. */
const MOST_LINES = 40;
/** The fit mostly settles in the second round. */
const MOST_ROUNDS = 5;

function say(title: string, lines: string[] = []): void {
  console.log(title);
  for (const line of lines.slice(0, MOST_LINES)) console.log(`  ${line}`);
  if (lines.length > MOST_LINES) console.log(`  and ${lines.length - MOST_LINES} more`);
}

/** Says what is wrong. The command goes on, but it ends with an error. */
function fail(title: string, lines: string[] = []): void {
  process.exitCode = 1;
  say(title, lines);
}

/** Writes a file if it is not up to date. With --check it only says so. Returns true if the file was not up to date. */
function save<Name extends keyof DataFiles>(name: Name, content: DataFiles[Name], changes: string[]): boolean {
  const text = asText(name, content);
  if (text === textOf(name)) {
    say(`${name} is up to date.`);
    return false;
  }
  const what = changes.length ? changes : ['only the order or the spaces'];
  if (options.check) fail(`${name} is not up to date. These entries differ:`, what);
  else {
    write(name, text);
    say(`${name} has changed:`, what);
  }
  return true;
}

async function updateLinks(research: Research): Promise<LinkData[]> {
  const { links, changes } = mergeLinks(read('links.json'), research);
  const changed = save('links.json', links, changes);
  if (options.mask && !(changed && options.check)) return fitDetour(links, research, options.mask);

  if (options.mask) say('fit.json was not checked, because it needs a links.json that is up to date.');
  else say('fit.json was not checked. It needs a map of land and sea: npm run data -- --mask <file>');
  const unknown = links.filter(({ m, sea }) => m === 'fib' && sea === undefined).map(({ id }) => id);
  if (unknown.length)
    fail('These cables have no share at sea, so their calculated time is wrong. Use --mask:', unknown);
  return links;
}

/** Fits the usual detour of cables again and writes the share of each cable at sea. Returns the links. */
async function fitDetour(before: LinkData[], research: Research, mask: string): Promise<LinkData[]> {
  const unconfirmed = [...research.links].filter(([, { route }]) => route.verdict === 'unsourced').map(([id]) => id);
  const task: FitTask = { mask, unconfirmed };
  let links = before;
  // New shares can change which cables count, so the fit runs again until nothing changes.
  for (let round = 1; round <= MOST_ROUNDS; round++) {
    const { fit, factors, shares, report } = await inThread<FitResult>('./fit.ts', task);
    const next = withShares(links, shares);
    links = next.links;
    const old = read('fit.json');
    const newLinks = save('links.json', links, next.changes);
    const newFit = save('fit.json', fit, [`it was ${JSON.stringify(old)}`, `now it's ${JSON.stringify(fit)}`]);
    if ((newLinks || newFit) && !options.check) continue;

    say('The fit of the cables:', report);
    if (factors.sea !== DETOUR.sea || factors.land !== DETOUR.land) {
      const wanted = `${factors.sea} at sea and ${factors.land} on land`;
      fail(`DETOUR in src/model/routes.ts must be ${wanted}. Change it there and run this command again.`);
    }
    return links;
  }
  fail('The fit of the cables does not settle. Look at the last changes above.');
  return links;
}

function updateFacts(links: LinkData[], research: Research): void {
  const { facts, problems, withoutSource } = packFacts(links, research);
  save('facts.json', facts, changedFacts(read('facts.json'), facts));
  if (problems.length) fail('Something is missing:', problems);
  if (withoutSource.length) say(`Notes without a source, only with a remark: ${withoutSource.join(', ')}`);
  const count = (table: object) => Object.keys(table).length;
  const what = `${count(facts.links)} links, ${count(facts.fact)} notes, ${count(facts.air)} rows of the radio list`;
  say(`facts.json has ${facts.src.length} sources for ${what} and ${count(facts.city)} cities.`);
}

async function updateSatelliteTimes(): Promise<void> {
  const old = read('satellite-times.json');
  if (options.satellites) {
    const times = await allTimes();
    save('satellite-times.json', times, changedEntries(old, times));
    return;
  }
  const odd = oddPairs(old);
  if (odd.length) fail('satellite-times.json does not fit the cities. Run npm run data -- --satellites. Pairs:', odd);
}

const research = readResearch(RESEARCH);
const links = await updateLinks(research);
updateFacts(links, research);
await updateSatelliteTimes();
const unused = unusedSources();
if (unused.length) say(`Nothing uses these sources in src/data/sources.ts: ${unused.join(', ')}`);
