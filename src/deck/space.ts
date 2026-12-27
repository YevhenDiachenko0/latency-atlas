// Satellites against the best route we know, for an extra delay that the visitor chooses.
import { type Aim, compareMore } from '../model/duel.ts';
import { duelRows, LONGEST_DELAY, winsInShort, winsInWords } from '../text/duel.ts';
import { buttonsOf, onButton } from '../ui/buttons.ts';
import { $, press, sayLater } from '../ui/dom.ts';

const slider = $('lag', HTMLInputElement);
/** The delay that the visitor has chosen, in ms. */
export const extraDelay = (): number => Number(slider.value);

let aim: Aim = 0;
export const laserAim = (): Aim => aim;

const say = sayLater('wonsay');
/** Shows how much extra delay satellites can afford. */
function show(): void {
  const delay = extraDelay();
  $('lagv').textContent = delay ? `+${delay} ms` : 'none';
  slider.setAttribute('aria-valuetext', delay ? `${delay} ms` : 'none');
  slider.style.setProperty('--v', `${(delay * 100) / LONGEST_DELAY}%`);
  $('won').innerHTML = winsInWords(delay, aim);
  $('duel').innerHTML = duelRows(delay, aim);
}
/** After a choice of the visitor, screen readers hear the result. */
function choose(): void {
  show();
  say(winsInShort(extraDelay(), aim));
}

/** So many pairs take a slow phone about 25 ms. */
const AT_ONCE = 100;
/** Compares all pairs before the visitor moves the slider, in small pieces, so that the page keeps answering. */
function prepare(): void {
  if (compareMore(AT_ONCE)) setTimeout(prepare, 30);
}

/** The page comes with the result for no extra delay, because the build writes it. */
export function startSpace(): void {
  slider.oninput = choose;
  onButton($('aim'), (chosen) => {
    aim = chosen.dataset.k === '1' ? 1 : 0;
    for (const button of buttonsOf($('aim'))) press(button, button === chosen);
    choose();
  });
  // A browser may bring the slider back to where the visitor left it.
  if (extraDelay()) show();
  addEventListener('load', () => setTimeout(prepare, 500));
}
