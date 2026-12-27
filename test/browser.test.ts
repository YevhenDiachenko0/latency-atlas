// Opens the map and the deck in Google Chrome and does what a visitor does first. Without Google Chrome it's skipped.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { setTimeout as nap } from 'node:timers/promises';
import * as esbuild from 'esbuild';
import { DATA } from '../src/data/index.ts';
import { kindsBetween, lightRoute, route } from '../src/model/routes.ts';
import { labeledTime } from '../src/text/format.ts';
import { STEPS } from '../src/text/lesson.ts';
import { routeTitle } from '../src/text/route.ts';
import { buildSite } from '../tools/build.ts';
import { expectNone } from '../tools/expect.ts';
import { type Chrome, chromeProgram, startChrome, type Tab } from '../tools/pictures/chrome.ts';

const skip = chromeProgram ? false : 'this computer has no Google Chrome. Install it to test the page in a browser.';

/** Wide enough for the card beside the map, and low, because a computer without a graphics card draws slowly. */
const DESKTOP = { width: 1080, height: 480, calm: true };
const SMALLEST_PHONE = { width: 320, height: 568, phone: true };

let folder: string;
let offlineFile: string;
let chrome: Chrome;
let server: esbuild.BuildContext;
let desktop: Tab;
let phone: Tab;
/** The address of the site, without a slash at the end. */
let address: string;

/** Waits until a part of the page shows these words. */
async function expectWords(tab: Tab, selector: string, words: string): Promise<void> {
  const read = (): Promise<string> =>
    tab.run((selector) => document.querySelector<HTMLElement>(selector)?.textContent ?? '', selector);
  try {
    await tab.until(
      (selector, words) =>
        // A number and its unit stay on one line with a space of another kind.
        document.querySelector<HTMLElement>(selector)?.textContent.replace(/\s+/g, ' ').includes(words) ?? false,
      selector,
      words,
    );
  } catch {
    const errors = tab.errors.join(' | ') || 'none';
    assert.fail(
      `${selector} should show “${words}”, but it shows “${await read()}”. Errors in the console: ${errors}. How to repair it: open the page with npm run serve and do the same there. If the page is right and only its parts have new names, change the names in this test.`,
    );
  }
}

/** On the deck: goes to the second step of the lesson. */
async function nextStep(tab: Tab): Promise<void> {
  await tab.click('#st-next');
  await expectWords(tab, '#st-p .on h3', STEPS[1].h);
}

/** Everything that sticks out of the screen on the right. */
const tooWide = (tab: Tab): Promise<string[]> =>
  tab.run(() => {
    const sticksOut = (element: Element | null): boolean =>
      element !== null && element.getBoundingClientRect().right > screen.width + 0.5;
    const isCutOff = (element: Element | null): boolean =>
      element !== null &&
      element !== document.body &&
      (getComputedStyle(element).overflowX !== 'visible' || isCutOff(element.parentElement));
    // Of a wide element with all its contents only the element itself is named.
    return [...document.querySelectorAll('*')]
      .filter((element) => sticksOut(element) && !sticksOut(element.parentElement))
      .filter((element) => !isCutOff(element.parentElement))
      .map((element) => {
        const words = element.textContent.replace(/\s+/g, ' ').trim().slice(0, 40);
        const place = element.closest('[id]')?.id ?? 'page';
        return `<${element.tagName.toLowerCase()}> in #${place}, ${Math.round(element.getBoundingClientRect().right)} pixels: “${words}”`;
      });
  });

describe('the built pages in Google Chrome', { skip }, () => {
  before(async () => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-test-'));
    const site = path.join(folder, 'site');
    offlineFile = path.join(folder, 'offline.html');
    server = await esbuild.context({});
    [chrome] = await Promise.all([startChrome(), buildSite({ folder: site, offlineFile })]);
    const { port } = await server.serve({ servedir: site, host: '127.0.0.1' });
    address = `http://127.0.0.1:${port}`;
    [desktop, phone] = await Promise.all([chrome.open(DESKTOP), chrome.open(SMALLEST_PHONE)]);
    await phone.limitNetwork(0);
    await Promise.all([desktop.open(`${address}/#chi-nyc`), phone.open(`file://${offlineFile}#nyc-lon`)]);
  });
  after(async () => {
    await chrome?.close();
    await server?.dispose();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  test('a route shows its time', async () => {
    await expectWords(desktop, '#time', labeledTime(route('chi', 'nyc', 'clear')));
  });

  test('the map starts with the answer that stands in its HTML', async () => {
    const changedOn = async (page: string): Promise<string[]> => {
      const tab = await chrome.open(DESKTOP);
      // This needs only the script, so it doesn't wait for the globe.
      await tab.send('Page.navigate', { url: address + page });
      await tab.until(() => document.body?.dataset.mode === 'trade');
      const changed = await tab.run(async () => {
        const page = new DOMParser().parseFromString(await (await fetch(location.pathname)).text(), 'text/html');
        const read = (page: Document, id: string): string =>
          page.getElementById(id)?.outerHTML.replace(/\s|&nbsp;/g, ' ') ?? '';
        const parts = ['ask', 'time', 'why', 'sum', 'wx'].filter((id) => read(page, id) !== read(document, id));
        return page.title === document.title ? parts : [...parts, 'title'];
      });
      const now = await tab.run(() => location.href);
      await tab.close();
      return now === address + page ? changed : [...changed, `address, now ${now}`];
    };
    const changed = await Promise.all(['/', '/new-york-to-frankfurt/'].map(changedOn));
    expectNone(changed.flat(), 'These parts change when the script starts. Let tools/page.ts write the same.');
  });

  test('a major route has an address of its own, and the browser goes back without loading the page again', async () => {
    const shows = async (place: string, a: string, b: string): Promise<void> => {
      await desktop.until((href) => location.href === href, address + place);
      await expectWords(desktop, '#time', labeledTime(route(a, b, 'clear')));
      assert.equal(await desktop.run(() => document.title), routeTitle(a, b));
    };
    await desktop.run(() => document.body.setAttribute('data-same', ''));
    await shows('/chicago-to-new-york/', 'chi', 'nyc');
    await desktop.click('#famous');
    await desktop.click('#picker [data-p="nyc-tyo"]');
    await shows('/new-york-to-tokyo/', 'nyc', 'tyo');
    await desktop.click('#swap');
    await shows('/new-york-to-tokyo/#tyo-nyc', 'tyo', 'nyc');
    await desktop.run(() => history.go(-2));
    await shows('/chicago-to-new-york/', 'chi', 'nyc');
    assert.ok(await desktop.run(() => document.body.hasAttribute('data-same')), 'The page was loaded again.');
  });

  test('the drawn Earth takes the place of the still picture', async () => {
    const tab = await chrome.open(DESKTOP);
    await tab.open(`${address}/`);
    await tab.until(() => {
      const [picture, earth] = ['still', 'gl'].map((id) =>
        getComputedStyle(document.getElementById(id) ?? document.body),
      );
      return picture.visibility === 'hidden' && earth.opacity === '1';
    });
  });

  test('one kind of link alone shows its own time, and only the kinds between the two cities can be chosen', async () => {
    await desktop.click('#opt');
    const shown = await desktop.run(() =>
      [...document.querySelectorAll<HTMLElement>('#kind [data-k]')]
        .filter((b) => b.offsetHeight)
        .map((b) => b.dataset.k),
    );
    assert.deepEqual(shown, ['all', ...kindsBetween('chi', 'nyc')]);
    await desktop.click('#kind [data-k="fib"]');
    await expectWords(desktop, '#time', labeledTime(route('chi', 'nyc', 'both')));
    await desktop.click('#kind [data-k="all"]');
    await expectWords(desktop, '#time', labeledTime(route('chi', 'nyc', 'clear')));
    await desktop.click('#opt');
  });

  test('rain makes the route slower', async () => {
    await desktop.click('#wx [data-k="rain"]');
    await expectWords(desktop, '#time', labeledTime(route('chi', 'nyc', 'rain')));
  });

  test('the card shows the sources and the details, one at a time', async () => {
    const hasFocus = (selector: string): Promise<boolean> =>
      desktop.run((selector) => document.activeElement === document.querySelector(selector), selector);
    await desktop.click('#sources');
    await expectWords(desktop, '#card', 'Bandwidth');
    await desktop.click('#card [data-panel="details"]');
    await expectWords(desktop, '#card', labeledTime(route('chi', 'nyc', 'clear')));
    assert.ok(await hasFocus('#card [data-panel="details"]'), 'The keyboard should stay on the button of the part.');
    await desktop.press('Escape');
    assert.equal(await desktop.run(() => document.getElementById('card')?.offsetHeight), 0);
    assert.ok(await hasFocus('#info'), 'The keyboard should go back to a button that opens the card.');
  });

  test('satellites show only with the theory, and without the real links the light limit is left', async () => {
    const hasSatellites = async (): Promise<boolean> => {
      await desktop.click('#info');
      return desktop.run(() => document.getElementById('card')?.textContent.includes('Laser satellites') ?? false);
    };
    assert.equal(await hasSatellites(), false);
    await desktop.click('#opt');
    await desktop.click('#theory');
    assert.equal(await hasSatellites(), true);
    await desktop.click('#opt');
    await desktop.click('#actual');
    await expectWords(desktop, '#time', labeledTime(lightRoute('chi', 'nyc')));
    // Without the theory nothing would be left, so the real links come back.
    await desktop.click('#theory');
    await expectWords(desktop, '#time', labeledTime(route('chi', 'nyc', 'rain')));
    await desktop.click('#opt');
  });

  test('the news reaches all cities at the end of the clock, and none at the start', async () => {
    const others = DATA.cities.length - 1;
    await desktop.click('#m-shock');
    await expectWords(desktop, '#later', 'News in all cities');
    await desktop.run(() => document.getElementById('jbox')?.focus());
    await desktop.press('PageDown', 10);
    await expectWords(desktop, '#later', `News in 0 of ${others} cities`);
    await desktop.click('#m-trade');
    await desktop.until(() => document.getElementById('later')?.hidden === true);
  });

  test('the offline file works without a network', async () => {
    await expectWords(phone, '#time', labeledTime(route('nyc', 'lon', 'clear')));
    const asked = phone.requests.filter((request) => !/^(?:file|data|blob):/.test(request));
    expectNone(asked, 'The offline file must carry everything itself. Put this file into it in tools/build.ts.');
  });

  test('the way to the deck and back leads to the same route', async () => {
    const linkTo = (selector: string): Promise<string> =>
      desktop.run((selector) => document.querySelector<HTMLAnchorElement>(selector)?.href ?? '', selector);
    await desktop.open(await linkTo('#howto'));
    await nextStep(desktop);
    assert.equal(await linkTo('#tomap'), `${address}/chicago-to-new-york/#chi-nyc-rain`);
  });

  test('old addresses of the lessons lead to the deck', async () => {
    await desktop.open(`${address}/#weather`);
    await desktop.until((end) => location.href === end, `${address}/how-it-works/#weather`);
  });

  test('the map does not scroll sideways on a phone of 320 pixels', async () => {
    expectNone(await tooWide(phone), 'These parts are wider than the screen. Make them narrower in src/style/.');
  });

  test('the offline file shows the deck and goes back to the map', async () => {
    const shown = (part: string): Promise<void> =>
      phone.until((part) => (document.querySelector<HTMLElement>(part)?.offsetHeight ?? 0) > 0, part);
    await phone.click('#howto');
    await shown('#story');
    await nextStep(phone);
    expectNone(
      await tooWide(phone),
      'These parts are wider than the screen. Make them narrower in src/style/deck.css.',
    );
    await phone.click('#tomap');
    await shown('#stage');
    await expectWords(phone, '#time', labeledTime(route('nyc', 'lon', 'clear')));
  });

  test('the offline file still has its map when the browser goes back from the deck', async () => {
    const tab = await chrome.open(SMALLEST_PHONE);
    await tab.open(`file://${offlineFile}`);
    await tab.click('#howto');
    await tab.until(() => document.body.dataset.page === 'deck');
    await nap(200);
    await tab.run(() => history.back());
    await tab.until(() => document.body.dataset.page === 'map');
    await nap(500);
    const drawn = await tab.run(() => {
      const canvas = document.getElementById('net');
      if (!(canvas instanceof HTMLCanvasElement) || !canvas.width) return false;
      const points = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
      return points?.some((value) => value > 0) ?? false;
    });
    assert.ok(drawn, 'The map is empty. Look at fitStage in src/ui/layout.ts.');
  });

  test('the console shows no error', () => {
    expectNone([...desktop.errors, ...phone.errors], 'Open the page in Chrome and look into its console.');
  });
});
