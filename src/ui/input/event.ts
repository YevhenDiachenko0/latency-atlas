// Small helpers for clicks and other events.
import { $ } from '../dom.ts';

/** The element that fits the selector and holds the target of the event, such as the button around an icon. */
export function closest(event: Event, selector: string): HTMLElement | null {
  return event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
}

export function onClick(id: string, action: (event: MouseEvent) => void): void {
  $(id).addEventListener('click', action);
}

/** Moves the keyboard to an element without scrolling. A list that was written again needs this, because its old buttons are gone. */
export function focusOn(selector: string): void {
  document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
}
