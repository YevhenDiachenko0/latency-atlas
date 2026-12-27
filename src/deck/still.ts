// Stops the small moving drawings: all of them with the button "Pause", and each one while it's out of view.
import { $, calm } from '../ui/dom.ts';

/** The maps of short links. Their dots move by themselves inside the SVG. */
const MAPS = ['metro-nj', 'metro-ldn', 'tky'];

/** The visitor has pressed "Pause". */
let paused = false;
export const isPaused = (): boolean => paused;

const onScreen = new Set<Element>();
function settle(map: Element): void {
  const svg = map.querySelector('svg');
  if (paused || !onScreen.has(map)) svg?.pauseAnimations();
  else svg?.unpauseAnimations();
}

function nameButtons(buttons: Iterable<Element>): void {
  for (const button of buttons) {
    button.innerHTML = `${paused ? 'Play' : 'Pause'}<span class="sr"> the moving dots</span>`;
  }
}

/** Connects the buttons "Pause". With reduced motion nothing moves, so there are none. */
export function startPausing(): void {
  const buttons = document.querySelectorAll<HTMLElement>('button.hold');
  if (calm) {
    for (const button of buttons) button.hidden = true;
    return;
  }
  const maps = MAPS.map((id) => $(id));
  const watchScreen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) onScreen.add(target);
      else onScreen.delete(target);
      settle(target);
    }
  });
  // Another size of the window draws the maps anew, and new drawings always move.
  const watchDrawing = new MutationObserver((changes) => {
    for (const { target } of changes) if (target instanceof Element) settle(target);
  });
  for (const map of maps) {
    settle(map);
    watchScreen.observe(map);
    watchDrawing.observe(map, { childList: true });
  }
  nameButtons(buttons);
  for (const button of buttons) {
    button.addEventListener('click', () => {
      paused = !paused;
      nameButtons(buttons);
      for (const map of maps) settle(map);
    });
  }
}
