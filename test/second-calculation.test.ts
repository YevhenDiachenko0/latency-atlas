// Why the page is calculated twice
//
// The page teaches with numbers, so a wrong number teaches something wrong. A test that uses the page's own formulas
// would only repeat its mistakes. The tests named second-calculation work out everything again and then compare: the
// distances, the times of the links, the routes, the satellites, and the numbers in the texts.
//
// What is independent: the folder second-calculation has its own formulas, from textbooks, from standards of the ITU and
// from the section Method on the page. For its own results it imports nothing from src/model or src/text. It searches
// routes with another algorithm, and it builds the satellites from their description in the text.
// What both share: the facts in src/data, such as places, paths and published times, and the four detours that the page
// chose. The second calculation cannot find a wrong fact there.
// Other tests compare the facts with their sources.
//
// If a test fails, either a number is wrong, or a sentence was reworded. Then change its pattern in the test too.
import test from 'node:test';
import { kmBetween } from '../src/model/geometry.ts';
import { allLinks, lightRoute, pointOf as pagePointOf } from '../src/model/routes.ts';
import { cityPairs, detour, fit, nameOf, pointOf } from './second-calculation/data.ts';
import { bestFit, confirmedCables, eightOfTen } from './second-calculation/detours.ts';
import { distance, LIGHT, shortestWayInHalves } from './second-calculation/earth.ts';
import { connections } from './second-calculation/network.ts';
import { Part } from './second-calculation/part.ts';

test('distances between all pairs of cities, and the time of light', (t) => {
  const part = new Part();
  // The test line in the manual of the Australian datum, from Flinders Peak to Buninyong.
  const angle = (degrees: number, minutes: number, seconds: number) => degrees + minutes / 60 + seconds / 3600;
  const line = distance(
    [angle(144, 25, 29.5244), -angle(37, 57, 3.7203)],
    [angle(143, 55, 35.3839), -angle(37, 39, 10.1561)],
  );
  part.compare('test line of 54.972271 km', line, 54.972271, 2e-6);
  let secondMethod = 0;
  for (const [a, b] of cityPairs) {
    const ours = distance(pointOf(a), pointOf(b));
    const name = `${nameOf(a)} to ${nameOf(b)}`;
    part.compare(`${name}, km`, ours, kmBetween(pagePointOf(a), pagePointOf(b)), 0.05);
    part.compare(`${name}, ms of light`, ours / LIGHT, lightRoute(a, b).ms, 0.001);
    if (ours < 19000) continue;
    secondMethod = Math.max(secondMethod, Math.abs(shortestWayInHalves(pointOf(a), pointOf(b)) - ours));
  }
  part.check('a second method for cities on opposite sides of the Earth', secondMethod < 0.001, `${secondMethod} km`);
  part.finish(t);
});

test('drawn paths and times of all links', (t) => {
  const part = new Part();
  const page = new Map(allLinks.map((link) => [link.id, link]));
  part.compare('number of links', connections.length, allLinks.length, 0);
  for (const { id, a, b, drawn, length, ms, back, calculated } of connections) {
    const link = page.get(id);
    const name = `${nameOf(a)} to ${nameOf(b)} (${id})`;
    part.compareShare(`${name}, km drawn`, drawn, link?.geo ?? Number.NaN, 0.0001);
    part.compareShare(`${name}, km used`, length, link?.len ?? Number.NaN, 0.0001);
    part.compareShare(`${name}, ${calculated ? 'calculated ' : ''}ms`, ms, link?.ms ?? Number.NaN, 0.0001);
    part.compareShare(`${name}, ms on the way back`, back, link?.back ?? Number.NaN, 0.0001);
  }
  const tooFast = connections.filter(
    ({ a, b, ms, back }) => Math.min(ms, back) < distance(pointOf(a), pointOf(b)) / LIGHT,
  );
  part.none(
    'no link is faster than light',
    tooFast.map(({ id }) => id),
  );
  part.finish(t);
});

test('the usual detour of a cable, and how far a calculated time can be off', (t) => {
  const part = new Part();
  const best = bestFit();
  const percent = (factor: number) => 100 * factor - 100;
  part.compare('detour at sea, % (the best fit and the page)', best.sea, percent(detour.sea), 1.1);
  part.compare('detour on land, % (the best fit and the page)', best.land, percent(detour.land), 1.1);
  part.compare('number of cables in the fit', confirmedCables.length, fit.n, 0);
  const { below, above } = eightOfTen(detour.sea, detour.land);
  part.compare('eight of ten known times, % below', below, fit.lo, 1.5);
  part.compare('eight of ten known times, % above', above, fit.hi, 1.5);
  part.finish(t);
});
