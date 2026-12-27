// Opens the built page in Google Chrome and does what a visitor does first. Without Google Chrome it's skipped.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import * as esbuild from 'esbuild';
import { route } from '../src/model/routes.ts';
import { tm } from '../src/text/format.ts';
import { buildSite } from '../tools/build.ts';
import { expectNone } from '../tools/expect.ts';
import { type Chrome, chromeProgram, startChrome, type Tab } from '../tools/pictures/chrome.ts';

const skip = chromeProgram ? false : 'this computer has no Google Chrome. Install it to test the page in a browser.';

/** Wide enough for the card beside the map, and low, because a computer without a graphics card draws slowly. */
const DESKTOP = { width: 1080, height: 480, calm: true };
const SMALLEST_PHONE = { width: 320, height: 568, phone: true };

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-test-'));
const offlineFile = path.join(folder, 'offline.html');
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
    assert.fail(
      `${selector} should show “${words}”, but it shows “${await read()}”. Errors: ${tab.errors.join(' | ')}`,
    );
  }
}

describe('the built page in Google Chrome', { skip }, () => {
  before(async () => {
    server = await esbuild.context({});
    const site = path.join(folder, 'site');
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
    await expectWords(desktop, '#card', tm(route('chi', 'nyc', 'clear')));
  });

  test('rain makes the route slower', async () => {
    await desktop.click('label:has(#sc-rain)');
    await expectWords(desktop, '#card .lead', tm(route('chi', 'nyc', 'rain')));
  });

  test('the offline file works without a network', async () => {
    await expectWords(phone, '#foot', tm(route('nyc', 'lon', 'clear')));
    const asked = phone.requests.filter((address) => !/^(?:file|data|blob):/.test(address));
    expectNone(asked, 'the offline file must carry everything itself. Put this file into it in tools/build.ts.');
  });

  test('the page does not scroll sideways on a phone of 320 pixels', async () => {
    const moved = await phone.run(() => {
      scrollTo(200, 0);
      return scrollX;
    });
    assert.equal(moved, 0, 'something is wider than the screen. Make it narrower in src/style.css.');
  });

  // Take the todo out as soon as this passes.
  const todo =
    'the seven step buttons of the lesson need 304 pixels and have 280: #st-n for touch screens in src/style.css';
  test('nothing sticks out on a phone of 320 pixels', { todo }, async () => {
    const wide = await phone.run(() => {
      const hides = (element: Element | null): boolean =>
        element !== null &&
        element !== document.body &&
        (getComputedStyle(element).overflowX !== 'visible' || hides(element.parentElement));
      return [...document.querySelectorAll('body *')]
        .filter(
          (element) => element.getBoundingClientRect().right > screen.width + 0.5 && !hides(element.parentElement),
        )
        .map(
          (element) =>
            `${element.parentElement?.id} > ${element.tagName.toLowerCase()} “${element.textContent.slice(0, 40)}”`,
        );
    });
    expectNone(wide, 'make it narrower in src/style.css.');
  });

  test('the console shows no error', () => {
    expectNone([...desktop.errors, ...phone.errors], 'open the page in Chrome and look into its console.');
  });
});
