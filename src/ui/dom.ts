// Small helpers for both pages.

/** The element with this id on the page. With a class as second argument it also checks the kind: $('gl', HTMLCanvasElement). Parts of a drawing need it: $('rd-air', SVGPathElement). */
export function $(id: string): HTMLElement;
export function $<T extends Element>(id: string, kind: new () => T): T;
export function $(id: string, kind: new () => Element = HTMLElement): Element {
  const element = document.getElementById(id);
  if (element instanceof kind) return element;
  throw new Error(`The page has no ${kind.name} with the id "${id}"`);
}

/** An element that is only sometimes on the page, such as a part of the open menu. */
export const find = (id: string): HTMLElement | null => document.getElementById(id);

/** What draws on a canvas. */
export type Pen = CanvasRenderingContext2D;
export function penOf(canvas: HTMLCanvasElement): Pen {
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw on a canvas');
  return pen;
}

/** Tells buttons and screen readers if something is on. */
export function press(element: Element, on: boolean): void {
  element.setAttribute('aria-pressed', String(on));
}

/** The visitor asked the system for less motion. */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Room for the card beside the map. */
export const wide = matchMedia('(min-width:1061px)');

/** Gives screen readers a sentence once the visitor pauses, because they would read out every step of a slider or a search. */
export function sayLater(id: string): (words: string) => void {
  let timer = 0;
  return (words) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      $(id).textContent = words;
    }, 500);
  };
}

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// What the visitor has chosen stays in the browser. A browser may forbid that. Then the page starts afresh each time.
export function saved(key: string): string | null {
  try {
    return localStorage.getItem(`atlas-${key}`);
  } catch {
    return null;
  }
}
export function save(key: string, value: number): void {
  try {
    localStorage.setItem(`atlas-${key}`, String(value));
  } catch {
    // Nothing is lost but the choice.
  }
}
