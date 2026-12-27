// Small helpers for clicks and other events.
import { $ } from '../dom.ts';

/** The element that fits the selector and holds the target of the event, such as the button around an icon. */
export function closest(event: Event, selector: string): HTMLElement | null {
  return event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
}

export function onClick(id: string, action: (event: MouseEvent) => void): void {
  $(id).addEventListener('click', action);
}

/** A place on the screen in pixels. */
export type XY = [x: number, y: number];

/** A finger on a button may still mean the map: it does as soon as it moves this many pixels. */
const SWIPE = 10;
/** The way of a swipe, or null while it's still a tap. */
export function swipeFrom([x, y]: XY, { clientX, clientY }: MouseEvent, least = SWIPE): 'across' | 'along' | null {
  const across = Math.abs(clientX - x);
  const along = Math.abs(clientY - y);
  if (Math.max(across, along) < least) return null;
  return across < along ? 'along' : 'across';
}

/** A tap beside something that covers the map closes it and does nothing else, whatever button lies under the finger. */
export function onTapBeside(box: string, isOpen: () => boolean, close: () => void): void {
  // Who marks text in the box and lets go beside it doesn't want to close it.
  let beganInside = false;
  document.addEventListener('pointerdown', (event) => (beganInside = closest(event, box) !== null), { capture: true });
  document.addEventListener(
    'click',
    (event) => {
      if (!isOpen() || closest(event, box)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!beganInside) close();
    },
    { capture: true },
  );
}

/** Moves the keyboard to an element without scrolling. A list that was written again needs this, because its old buttons are gone. */
export function focusOn(selector: string): void {
  document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
}
