// Checks the words about pairs of cities in pages/pairs.json: their numbers and their sources.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cityPairs, type PairText, sources } from '../tools/pages/data.ts';
import { factSheet, unknownNumbers } from '../tools/pair.ts';

test('every number in the texts about pairs of cities agrees with the data', () => {
  for (const pair of cityPairs()) assert.deepEqual(unknownNumbers(pair), [], `${pair.name} in pages/pairs.json`);
});

test('every note in these texts has a source', () => {
  for (const { name, lead, text } of cityPairs()) {
    const ids = [...[lead, ...text].join(' ').matchAll(/\{([^{}]+)\}/g)].map(([, id]) => id);
    const missing = ids.filter((id) => !(id.startsWith('link:') ? sources.links[id.slice(5)] : sources.fact[id]));
    assert.deepEqual(missing, [], `${name} in pages/pairs.json`);
  }
});

test('the check finds wrong numbers', () => {
  const [exact = ''] = /(?<=Light limit )[\d.]+/.exec(factSheet('nyc', 'lon')) ?? [];
  const rounded = Math.round(Number(exact));
  const about = (lead: string, ...text: string[]): PairText => ({ a: 'nyc', b: 'lon', lead, text, alt: '' });
  assert.deepEqual(unknownNumbers(about(`Light needs ${exact} ms.`, `That is about ${rounded} ms.`)), []);
  assert.equal(unknownNumbers(about('A message needs 7,777.7 ms.')).length, 1);
  assert.equal(
    unknownNumbers(about(`Light needs ${exact} ms.`, 'The cable is 98,765 km long, about 87,654 km.')).length,
    2,
  );
});

test('a number may come from a remark that the text cites', () => {
  const cited = {
    a: 'nyc',
    b: 'lon',
    lead: 'In half of all races the winner was ahead by 46 µs or less.{race-length}',
    text: [],
    alt: '',
  };
  assert.deepEqual(unknownNumbers(cited), []);
  assert.equal(unknownNumbers({ ...cited, lead: cited.lead.replace('{race-length}', '') }).length, 1);
});
