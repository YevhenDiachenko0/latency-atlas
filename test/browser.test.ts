// Opens the built page in Google Chrome and does what a visitor does first. Without Google Chrome it's skipped.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import * as esbuild from 'esbuild';
import { route } from '../src/model/routes.ts';
import { labeledTime } from '../src/text/format.ts';
import { buildSite } from '../tools/build.ts';
import { expectNone } from '../tools/expect.ts';
import { type Chrome, chromeProgram, startChrome, type Tab } from '../tools/pictures/chrome.ts';

const skip = chromeProgram ? false : 'this computer has no Google Chrome. Install it to test the page in a browser.';

/** Wide enough for the card beside the map, and low, because a computer without a graphics card draws slowly. */
const DESKTOP = { width: 1080, height: 480, calm: true };
const SMALLEST_PHONE = { width: 320, height: 568, phone: true };

/** The seven step buttons of the lesson need 304 pixels and have 280. Take this out when src/style.css is repaired (#st-n for touch screens). */
const KNOWN_TO_STICK_OUT = '#st-n button';

let folder: string;
let chrome: Chrome;
let server: esbuild.BuildContext;
let desktop: Tab;
let phone: Tab;

/** Waits until a part of the page shows these words. */
async function expectWords(tab: Tab, selector: string, words: string): Promise<void> {
  const read = (): Promise<string> =>
    tab.run((selector) => document.querySelector<HTMLElement>(selector)?.textContent ?? '', selector);
  try {
    await tab.until(
      (selector, words) => document.querySelector<HTMLElement>(selector)?.textContent.includes(words) ?? false,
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

describe('the built page in Google Chrome', { skip }, () => {
  before(async () => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-test-'));
    const site = path.join(folder, 'site');
    const offlineFile = path.join(folder, 'offline.html');
    server = await esbuild.context({});
    [chrome] = await Promise.all([startChrome(), buildSite({ folder: site, offlineFile })]);
    const { port } = await server.serve({ servedir: site, host: '127.0.0.1' });
    [desktop, phone] = await Promise.all([chrome.open(DESKTOP), chrome.open(SMALLEST_PHONE)]);
    await phone.limitNetwork(0);
    await Promise.all([desktop.open(`http://127.0.0.1:${port}/#chi-nyc`), phone.open(`file://${offlineFile}#nyc-lon`)]);
  });
  after(async () => {
    await chrome?.close();
    await server?.dispose();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  test('a route shows its time', async () => {
    await expectWords(desktop, '#card', labeledTime(route('chi', 'nyc', 'clear')));
  });

  test('rain makes the route slower', async () => {
    await desktop.click('label:has(#sc-rain)');
    await expectWords(desktop, '#card .lead', labeledTime(route('chi', 'nyc', 'rain')));
  });

  test('the offline file works without a network', async () => {
    await expectWords(phone, '#foot', labeledTime(route('nyc', 'lon', 'clear')));
    const asked = phone.requests.filter((address) => !/^(?:file|data|blob):/.test(address));
    expectNone(asked, 'The offline file must carry everything itself. Put this file into it in tools/build.ts.');
  });

  test('the page does not scroll sideways on a phone of 320 pixels', async () => {
    const wide = await phone.run((known) => {
      const sticksOut = (element: Element | null): boolean =>
        element !== null && element.getBoundingClientRect().right > screen.width + 0.5;
      const isCutOff = (element: Element | null): boolean =>
        element !== null &&
        element !== document.body &&
        (getComputedStyle(element).overflowX !== 'visible' || isCutOff(element.parentElement));
      // Of a wide element with all its contents only the element itself is named.
      return [...document.querySelectorAll('*')]
        .filter((element) => sticksOut(element) && !sticksOut(element.parentElement))
        .filter((element) => !isCutOff(element.parentElement) && !element.matches(known))
        .map((element) => {
          const words = element.textContent.replace(/\s+/g, ' ').trim().slice(0, 40);
          const place = element.closest('[id]')?.id ?? 'page';
          return `<${element.tagName.toLowerCase()}> in #${place}, ${Math.round(element.getBoundingClientRect().right)} pixels: “${words}”`;
        });
    }, KNOWN_TO_STICK_OUT);
    expectNone(wide, 'These parts are wider than the screen. Make them narrower in src/style.css.');
  });

  test('the console shows no error', () => {
    expectNone([...desktop.errors, ...phone.errors], 'Open the page in Chrome and look into its console.');
  });
});
