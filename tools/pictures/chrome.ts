/// <reference lib="dom" />
// Opens pages in a Google Chrome that nobody sees and uses them as a visitor does: with addresses, clicks and keys.
// The makers of the pictures and test/browser.test.ts share it. It works with Google Chrome on a Mac and on Linux.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { setTimeout as nap } from 'node:timers/promises';

const PROGRAMS = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'];
/** Undefined if this computer has no Google Chrome. */
export const chromeProgram: string | undefined = PROGRAMS.find((file) => fs.existsSync(file));

const FLAGS = [
  '--headless=new',
  '--remote-debugging-pipe',
  '--no-first-run',
  '--hide-scrollbars',
  '--disable-background-networking',
  '--disable-component-update',
];
/** A computer without a screen has no graphics card either, so Chrome draws the globe with the processor. */
const WITHOUT_GRAPHICS_CARD = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

function flags(): string[] {
  if (process.platform === 'darwin') return [...FLAGS, '--use-angle=metal'];
  // Chrome's sandbox refuses to run as root, which is the usual user in a container.
  const asRoot = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  return [...FLAGS, ...WITHOUT_GRAPHICS_CARD, ...asRoot];
}

/** Longest time to wait for the page, in ms. GitHub's computer has no graphics card and needs about 20 seconds to start a map. */
const PATIENCE = 60_000;

// ---------- the wire to Chrome

/** What Chrome sends: the answer to a command, or news from a page. */
interface Message {
  id?: number;
  sessionId?: string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { message: string };
}
interface Waiting {
  resolve(result: unknown): void;
  reject(reason: Error): void;
}
type Send = (method: string, params?: object, sessionId?: string) => Promise<unknown>;

/** Commands and answers of the Chrome DevTools Protocol are JSON with a zero byte at the end. */
function connect(input: Writable, output: Readable, hear: (message: Message) => void): Send {
  const waiting = new Map<number, Waiting>();
  let lastId = 0;
  let rest = '';
  output.setEncoding('utf8').on('data', (text: string) => {
    const messages = (rest + text).split('\0');
    rest = messages.pop() ?? '';
    for (const json of messages) {
      const message = JSON.parse(json) as Message; // the protocol promises this shape
      const { id, result, error } = message;
      if (id === undefined) {
        hear(message);
        continue;
      }
      if (error) waiting.get(id)?.reject(new Error(error.message));
      else waiting.get(id)?.resolve(result);
      waiting.delete(id);
    }
  });
  output.on('close', () => {
    for (const { reject } of waiting.values()) reject(new Error('Google Chrome has stopped'));
  });
  return (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++lastId;
      waiting.set(id, { resolve, reject });
      input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
}

// ---------- one page

export interface TabOptions {
  width: number;
  height: number;
  /** Pixels of the picture for each pixel of the page. */
  scale?: number;
  /** A phone: touch, and a page as wide as the screen. */
  phone?: boolean;
  /** The visitor has asked for less motion. The page then shows the end of every movement at once. */
  calm?: boolean;
  /** Runs in the page before its own scripts. */
  before?: string;
}

/** Keys that the page knows, with their numbers. */
const KEYS: Record<string, number> = {
  Tab: 9,
  Enter: 13,
  Escape: 27,
  Space: 32,
  PageUp: 33,
  PageDown: 34,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
};
const TEXT_OF_KEY: Record<string, string> = { Enter: '\r', Space: ' ' };

export interface Tab {
  /** Sends a command of the Chrome DevTools Protocol to this page. */
  send(method: string, params?: object): Promise<unknown>;
  /** Runs a function in the page. It cannot see anything around it, only its arguments. */
  run<A extends unknown[], T>(work: (...args: A) => T | Promise<T>, ...args: A): Promise<T>;
  /** Runs a program that is given as text. */
  evaluate(code: string): Promise<unknown>;
  /** Opens an address and waits until the page is ready. For the map that means that the globe is there. */
  open(address: string): Promise<void>;
  /** Waits until the function gives true. */
  until<A extends unknown[]>(ready: (...args: A) => boolean, ...args: A): Promise<void>;
  /** Clicks with the mouse on the middle of an element. */
  click(selector: string): Promise<void>;
  type(text: string): Promise<void>;
  /** Presses a key, such as Tab, ArrowLeft or +. BackTab is Tab with Shift. */
  press(key: string, times?: number): Promise<void>;
  /** From now on the network has this speed in kbit/s. 0 cuts the connection. */
  limitNetwork(speed: number): Promise<void>;
  picture(file: string, options?: object): Promise<void>;
  close(): Promise<void>;
  /** Everything that went wrong in the page, and all addresses that it has asked for. */
  errors: string[];
  requests: string[];
}

export interface Chrome {
  open(options: TabOptions): Promise<Tab>;
  close(): Promise<void>;
}

/** The parts that we read from a value of the page. */
interface RemoteObject {
  value?: unknown;
  description?: string;
}
interface ErrorDetails {
  text: string;
  exception?: RemoteObject;
}
const sayError = ({ text, exception }: ErrorDetails): string => exception?.description ?? text;

/** News from the page that a test or a maker of pictures wants to know. */
function listen(tab: Tab, method: string, params: unknown): void {
  // The names of the fields come from the protocol.
  if (method === 'Network.requestWillBeSent') {
    const { request } = params as { request: { url: string } };
    tab.requests.push(request.url);
  } else if (method === 'Runtime.exceptionThrown') {
    const { exceptionDetails } = params as { exceptionDetails: ErrorDetails };
    tab.errors.push(sayError(exceptionDetails));
  } else if (method === 'Runtime.consoleAPICalled') {
    const { type, args } = params as { type: string; args: RemoteObject[] };
    const words = args.map((arg) => arg.value ?? arg.description).join(' ');
    if (type === 'error' || type === 'warning' || type === 'assert') tab.errors.push(`${type}: ${words}`);
  } else if (method === 'Log.entryAdded') {
    const { entry } = params as { entry: { level: string; text: string; url?: string } };
    if (entry.level === 'error') tab.errors.push(`${entry.text} ${entry.url ?? ''}`);
  }
}

function makeTab(send: Tab['send']): Tab {
  const evaluate = async (expression: string): Promise<unknown> => {
    const answer = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    const { result, exceptionDetails } = answer as { result: RemoteObject; exceptionDetails?: ErrorDetails };
    if (exceptionDetails) throw new Error(`In the page: ${sayError(exceptionDetails)}`);
    return result.value;
  };
  const tab: Tab = {
    send,
    evaluate,
    errors: [],
    requests: [],
    async run<A extends unknown[], T>(work: (...args: A) => T | Promise<T>, ...args: A) {
      const value = await evaluate(`(${work})(...${JSON.stringify(args)})`);
      return value as T; // the function has just returned it
    },
    async until(ready, ...args) {
      const end = Date.now() + PATIENCE;
      // While the browser goes from one page to the next, nobody answers.
      const ask = (): Promise<boolean> =>
        tab.run(ready, ...args).catch((error: Error) => {
          if (/navigated|context/.test(error.message)) return false;
          throw error;
        });
      while (!(await ask())) {
        if (Date.now() > end)
          throw new Error(
            `The page did not get ready. We waited for ${ready}. Errors: ${tab.errors.join(' | ') || 'none'}`,
          );
        await nap(20);
      }
    },
    async open(url) {
      await send('Page.navigate', { url });
      await tab.until(() => {
        const ready = document.body?.dataset.page === 'deck' || document.getElementById('load')?.hidden === true;
        return ready && document.readyState === 'complete';
      });
    },
    async click(selector) {
      const [x, y] = await tab.run((selector) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error(`Nothing on the page is ${selector}`);
        element.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        const { left, top, width, height } = element.getBoundingClientRect();
        if (!width || !height) throw new Error(`Nobody can click on ${selector}, it's hidden`);
        return [left + width / 2, top + height / 2];
      }, selector);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
        await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    },
    async type(text) {
      await send('Input.insertText', { text });
    },
    async press(name, times = 1) {
      const key = name === 'BackTab' ? 'Tab' : name;
      const text = TEXT_OF_KEY[key] ?? (key.length === 1 ? key : undefined);
      const event = {
        key: key === 'Space' ? ' ' : key,
        code: key,
        windowsVirtualKeyCode: KEYS[key] ?? key.charCodeAt(0),
        modifiers: name === 'BackTab' ? 8 : 0,
        text,
      };
      for (let i = 0; i < times; i++) {
        await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...event });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
      }
    },
    async limitNetwork(speed) {
      const bytes = speed * 125; // in a second
      const limits = { latency: 40, downloadThroughput: bytes, uploadThroughput: bytes };
      await send('Network.emulateNetworkConditions', { offline: speed === 0, ...limits });
    },
    async picture(file, options = {}) {
      const { data } = (await send('Page.captureScreenshot', { format: 'png', ...options })) as { data: string };
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
    },
    async close() {
      await send('Page.close');
    },
  };
  return tab;
}

// ---------- the browser

export async function startChrome(): Promise<Chrome> {
  if (!chromeProgram) throw new Error(`Google Chrome is needed. It should be in one of these places: ${PROGRAMS}`);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-chrome-'));
  const app = spawn(chromeProgram, [...flags(), `--user-data-dir=${profile}`], {
    stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
  });
  const stopped = new Promise((resolve) => app.on('exit', resolve));
  const tabs = new Map<string, Tab>();
  // Chrome reads commands from its fourth channel and answers on its fifth. Both are pipes, as asked above.
  const send = connect(app.stdio[3] as Writable, app.stdio[4] as Readable, ({ sessionId, method, params }) => {
    const tab = tabs.get(sessionId ?? '');
    if (tab && method) listen(tab, method, params);
  });
  return {
    async open({ width, height, scale = 1, phone = false, calm = false, before }) {
      const page = { url: 'about:blank', width, height, newWindow: true };
      const { targetId } = (await send('Target.createTarget', page)) as { targetId: string };
      const attached = await send('Target.attachToTarget', { targetId, flatten: true });
      const { sessionId } = attached as { sessionId: string };
      const tab = makeTab((method, params) => send(method, params, sessionId));
      tabs.set(sessionId, tab);
      for (const part of ['Page', 'Runtime', 'Network', 'Log']) await tab.send(`${part}.enable`);
      const screen = { width, height, deviceScaleFactor: scale, mobile: phone };
      await tab.send('Emulation.setDeviceMetricsOverride', screen);
      if (phone) await tab.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      const features = [{ name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' }];
      await tab.send('Emulation.setEmulatedMedia', { features });
      if (before) await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: before });
      return tab;
    },
    async close() {
      await send('Browser.close');
      await stopped;
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
