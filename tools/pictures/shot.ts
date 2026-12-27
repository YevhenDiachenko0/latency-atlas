// Takes a picture of any page, after a few steps that a visitor would do. For looking at a change without opening a window.
//   node tools/pictures/shot.ts ADDRESS WIDTHxHEIGHT[@SCALE] step step ...
// Before the page opens:
//   calm:on            the visitor has asked for less motion
//   net:off            there is no network. net:1600 makes it slow: 1,600 kbit/s
//   first:CODE         runs before the page's own scripts
// Then, in the order in which they stand:
//   wait:500           waits half a second
//   click:#play        clicks on an element
//   key:Tab*3          presses a key, here three times. BackTab is Tab with Shift
//   type:Chicago       writes into the field that has the focus
//   js:CODE            runs a program and prints its result
//   shot:FILE.png      takes a picture of the window
//   full:FILE.png      takes a picture of the whole page
// Under 760 pixels the page thinks that it's on a phone. At the end stand all errors and all requests.
import { setTimeout as nap } from 'node:timers/promises';
import { startChrome, type Tab } from './chrome.ts';

const USAGE = 'node tools/pictures/shot.ts http://127.0.0.1:8080/#nyc-lon 1280x800@2 wait:1000 shot:picture.png';
const BEFORE_THE_PAGE = ['calm', 'net', 'first'];
const PHONE = 760;

const [address, size, ...rest] = process.argv.slice(2);
const [, width, height, scale] = /^(\d+)x(\d+)(?:@([\d.]+))?$/.exec(size ?? '') ?? [];
if (!address || !width) throw new Error(`An address and a size are missing. For example: ${USAGE}`);
const steps = rest.map((step) => {
  const [, name, value] = /^(\w+):([\s\S]*)$/.exec(step) ?? [];
  if (!name) throw new Error(`A step looks like name:value, but this is ${step}`);
  return { name, value };
});
const before = (name: string): string | undefined => steps.find((step) => step.name === name)?.value;

async function pictureOfAll(tab: Tab, file: string): Promise<void> {
  // The protocol gives the size of the page in this shape.
  const { cssContentSize } = (await tab.send('Page.getLayoutMetrics')) as { cssContentSize: { height: number } };
  const clip = { x: 0, y: 0, width: Number(width), height: cssContentSize.height, scale: 1 };
  await tab.picture(file, { captureBeyondViewport: true, clip });
}

const DO: Record<string, (tab: Tab, value: string) => Promise<unknown>> = {
  wait: (_, value) => nap(Number(value)),
  click: (tab, value) => tab.click(value),
  type: (tab, value) => tab.type(value),
  shot: (tab, value) => tab.picture(value),
  full: pictureOfAll,
  key(tab, value) {
    const [key, times = '1'] = value.split(/\*(?=\d+$)/);
    return tab.press(key, Number(times));
  },
  async js(tab, value) {
    console.log('js:', JSON.stringify(await tab.evaluate(value)));
  },
};

const chrome = await startChrome();
try {
  const phone = Number(width) < PHONE;
  const tab = await chrome.open({
    width: Number(width),
    height: Number(height),
    scale: Number(scale ?? 1),
    phone,
    calm: before('calm') === 'on',
    before: before('first'),
  });
  const speed = before('net');
  if (speed) await tab.limitNetwork(speed === 'off' ? 0 : Number(speed));
  await tab.send('Page.navigate', { url: address });
  for (const { name, value } of steps) {
    if (BEFORE_THE_PAGE.includes(name)) continue;
    if (!DO[name]) throw new Error(`No step is called ${name}. There are ${[...BEFORE_THE_PAGE, ...Object.keys(DO)]}.`);
    await DO[name](tab, value);
  }
  const requests = new Set(tab.requests.map((url) => (url.startsWith('data:') ? 'data:' : url)));
  console.log(`${tab.requests.length} requests: ${[...requests].join(' ')}`);
  console.log(`${tab.errors.length} errors`, ...tab.errors);
} finally {
  await chrome.close();
}
