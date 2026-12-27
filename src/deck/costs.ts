// What an order costs: the visitor buys or sells shares in an invented order book and sees the bill.
import { costOf } from '../text/costs.ts';
import type { Side } from '../text/lesson.ts';
import { buttonsOf, onButton } from '../ui/buttons.ts';
import { $, press, sayLater } from '../ui/dom.ts';
import { numberNotes } from './notes.ts';

/** The side of the book that the order takes from: a buyer takes the offers to sell. */
let side: Side = 'ask';

const slider = $('size', HTMLInputElement);
const say = sayLater('billsay');

/** Shows the book and the bill for this order. Returns the cost in one sentence. */
function show(): string {
  const shares = Number(slider.value);
  const { size, book, bill, inShort } = costOf(side, shares);
  $('bk-you').innerHTML = book;
  $('sizev').textContent = size;
  slider.setAttribute('aria-valuetext', size);
  // How much of the slider is colored: it goes from 100 to 4,000 shares.
  slider.style.setProperty('--v', `${(shares - 100) / 39}%`);
  for (const button of buttonsOf($('side'))) press(button, button.dataset.k === side);
  $('bill').innerHTML = bill;
  numberNotes($('bill'));
  return inShort;
}

export function startCosts(): void {
  onButton($('side'), (button) => {
    side = button.dataset.k === 'bid' ? 'bid' : 'ask';
    say(show());
  });
  slider.oninput = () => say(show());
  show();
}
