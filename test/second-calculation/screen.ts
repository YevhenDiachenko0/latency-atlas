// Runs the functions that write numbers into the page, without a browser, and keeps what they write.
// So the test reads the same words as a visitor, whatever the code behind them looks like.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

type Listener = (event: object) => void;
const nothing = (): void => {};

/** An element that keeps its text and its listeners. Everything else that the page asks of it does nothing. */
class FakeElement {
  innerHTML = '';
  textContent = '';
  value = '';
  dataset: Record<string, string> = {};
  style = { setProperty: nothing };
  classList = { add: nothing, remove: nothing, toggle: nothing, contains: () => false };
  children: FakeElement[] = [];
  listeners: [kind: string, listener: Listener][] = [];

  get valueAsNumber(): number {
    return Number(this.value);
  }
  addEventListener(kind: string, listener: Listener): void {
    this.listeners.push([kind, listener]);
  }
  closest(): FakeElement {
    return this;
  }
  querySelector(): null {
    return null;
  }
  querySelectorAll(): FakeElement[] {
    return [];
  }
  /** The pen of a canvas. */
  getContext(): FakeElement {
    return new FakeElement();
  }
}
// The page may also use parts of an element that are missing here. They are functions without a result.
Object.setPrototypeOf(FakeElement.prototype, new Proxy({}, { get: () => nothing }));

const elements = new Map<string, FakeElement>();
/** The element with this id. It's made when somebody asks for it. */
export function element(id: string): FakeElement {
  const known = elements.get(id);
  if (known) return known;
  const made = new FakeElement();
  elements.set(id, made);
  return made;
}

/** The visitor uses an element: 'click' on a button with this data-k, or 'input' after a new value. */
export function use(id: string, kind: 'click' | 'input', choice: { k?: string; value?: string }): void {
  const target = element(id);
  if (choice.value !== undefined) target.value = choice.value;
  const button = new FakeElement();
  if (choice.k !== undefined) button.dataset.k = choice.k;
  // An event has functions such as preventDefault, which do nothing here, just like those of an element.
  const event = Object.assign(new FakeElement(), { target: kind === 'click' ? button : target, currentTarget: target });
  const listeners = target.listeners.filter(([name]) => name === kind).map(([, listener]) => listener);
  const own: unknown = Reflect.get(target, `on${kind}`);
  if (typeof own === 'function') listeners.push((e) => own.call(target, e));
  for (const listener of listeners) listener(event);
}

const src = path.join(import.meta.dirname, '../../src');
const files = fs
  .readdirSync(src, { recursive: true, encoding: 'utf8' })
  .filter((file) => /^(?:ui|deck)[\\/].*\.ts$/.test(file))
  .map((file) => ({ file: path.join(src, file), text: fs.readFileSync(path.join(src, file), 'utf8') }));

/** The parts of a browser that the files in src/ui and src/deck need when they load. */
function pretendToBeABrowser(): void {
  const page = new FakeElement();
  const document = {
    getElementById: element,
    createElement: () => new FakeElement(),
    body: page,
    documentElement: page,
  };
  const kinds = new Set(files.flatMap(({ text }) => text.match(/\b(?:HTML|SVG)\w*Element\b/g) ?? []));
  for (const kind of ['Element', 'HTMLElement', ...kinds]) Object.assign(globalThis, { [kind]: FakeElement });
  Object.assign(globalThis, {
    window: globalThis,
    document: Object.setPrototypeOf(document, page),
    location: { hash: '', search: '', pathname: '/' },
    matchMedia: () => ({ matches: false, addEventListener: nothing }),
    innerWidth: 1200,
    innerHeight: 800,
    devicePixelRatio: 1,
    addEventListener: nothing,
    requestAnimationFrame: nothing,
    IntersectionObserver: FakeElement,
    ResizeObserver: FakeElement,
  });
}
pretendToBeABrowser();

/** What a file in src/ui or src/deck exports under this name. The files may move, so all of them are searched. */
export async function exported(name: string): Promise<unknown> {
  const start = new RegExp(`^export (?:async )?(?:function|const|let) ${name}\\b`, 'm');
  const home = files.find(({ text }) => start.test(text));
  if (!home) throw new Error(`No file in src/ui or src/deck exports "${name}" any more`);
  const module: Record<string, unknown> = await import(pathToFileURL(home.file).href);
  return module[name];
}

/** Calls a function that writes a part of the page. */
export async function draw(name: string): Promise<void> {
  const part = await exported(name);
  if (typeof part !== 'function') throw new Error(`"${name}" is no function`);
  part();
}
