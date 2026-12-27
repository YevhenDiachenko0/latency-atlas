// The data files of the page must agree with research/, and one change in research/ must change only its own entries.
import assert from 'node:assert/strict';
import test from 'node:test';
import { changedFacts } from '../tools/data/changes.ts';
import { packFacts } from '../tools/data/facts.ts';
import { asText, RESEARCH, read, textOf } from '../tools/data/files.ts';
import { mergeLinks } from '../tools/data/merge.ts';
import { type Research, readResearch } from '../tools/data/research.ts';
import { oddPairs, timesOf } from '../tools/data/satellite-times.ts';
import { american } from '../tools/data/words.ts';

const REPAIR = 'Not up to date. Run "npm run data" and look at the changes.';
const REPAIR_SHARES =
  'Unknown share at sea. Run "npm run data -- --mask <map of land and sea>", see tools/data/fit.ts.';
const REPAIR_SATELLITES = 'Not up to date. Run "npm run data -- --satellites". It takes some minutes.';

/** Fails if the list is not empty, and prints the list and the command that repairs it. */
const none = (list: string[], repair: string) => assert.ok(!list.length, [repair, ...list.slice(0, 20)].join('\n  '));

const research = readResearch(RESEARCH);
const links = read('links.json');
const facts = read('facts.json');

test('links.json has the times and texts of research/', () => {
  const merged = mergeLinks(links, research);
  none(merged.changes, REPAIR);
  assert.ok(asText('links.json', merged.links) === textOf('links.json'), REPAIR);
});

test('every cable has its share at sea', () => {
  const without = links.filter(({ m, sea }) => m === 'fib' && sea === undefined).map(({ id }) => id);
  none(without, REPAIR_SHARES);
});

test('facts.json has the sources of research/', () => {
  const packed = packFacts(links, research);
  none(packed.problems, 'Something is missing in research/.');
  none(changedFacts(facts, packed.facts), REPAIR);
  assert.ok(asText('facts.json', packed.facts) === textOf('facts.json'), REPAIR);
});

test('satellite-times.json fits the cities and the simulation', () => {
  const times = read('satellite-times.json');
  none(oddPairs(times), REPAIR_SATELLITES);
  assert.deepEqual(timesOf(['nyc', 'chi']), times['nyc-chi'], REPAIR_SATELLITES);
});

// ---------- one change

/** A link with a researched time that no decision replaces. */
const LINK = 'chi-dal-fib';
const NEW_PAGE = 'https://example.org/new-page';

/** What changes in the two files after a change in a copy of the research. */
function after(change: (copy: Research) => void): { links: string[]; facts: string[] } {
  const now = mergeLinks(links, research).links;
  const copy = structuredClone(research);
  change(copy);
  const next = mergeLinks(now, copy);
  return {
    links: next.changes,
    facts: changedFacts(packFacts(now, research).facts, packFacts(next.links, copy).facts),
  };
}

test('a new time changes one link', () => {
  const changed = after((copy) => {
    const record = copy.links.get(LINK);
    assert.ok(record?.time.one_way_ms && !copy.decisions.has(LINK));
    record.time.one_way_ms += 0.5;
  });
  assert.equal(changed.links.length, 1);
  assert.match(changed.links[0], /^chi-dal-fib: the time was about [\d.]+ ms, ordinary network\. Now it's about /);
  assert.deepEqual(changed.facts, [`link ${LINK}`]);
});

test('a new text changes one link', () => {
  const changed = after((copy) => {
    const words = copy.words.get(LINK);
    assert.ok(words);
    words.text = 'A new text about the colour of fibre.';
  });
  assert.deepEqual(changed, { links: [`${LINK}: new text`], facts: [] });
});

test('a new source changes the link that cites it, although all later sources get new numbers', () => {
  const changed = after((copy) => {
    copy.links.get(LINK)?.route.src.unshift({ title: 'A new page', url: NEW_PAGE, date: '2026-12' });
  });
  assert.deepEqual(changed, { links: [], facts: [`link ${LINK}`, `source ${NEW_PAGE}`] });
});

test('a note, a link or words that are missing are reported', () => {
  const copy = structuredClone(research);
  copy.facts.delete('race-total');
  copy.extraFacts.delete('race-total');
  copy.links.delete('chi-nyc-mw');
  copy.words.delete(LINK);
  const problems = packFacts(links, copy).problems.join('\n');
  for (const name of ['race-total', 'chi-nyc-mw', LINK]) assert.match(problems, new RegExp(name));
});

test('our words get American spelling and dates, quotes and addresses keep theirs', () => {
  assert.equal(american('Fibre from 3 May 2026 to 7 and 8 June'), 'Fiber from May 3, 2026 to June 7 and 8');
  assert.equal(american("the operator's data centres"), 'the operator’s data centers');
  assert.equal(
    american('“the data centre” at https://example.org/centre'),
    '“the data centre” at https://example.org/centre',
  );
});
