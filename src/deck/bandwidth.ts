// The list of bandwidths: the visitor picks a message and sees how long each kind of link needs to send it.
import { capital } from '../text/format.ts';
import { MESSAGES, rateRows } from '../text/rates.ts';
import { buttonsOf, onButton } from '../ui/buttons.ts';
import { $, press } from '../ui/dom.ts';
import { numberNotes } from './notes.ts';

let [chosen] = MESSAGES;

function show(): void {
  for (const button of buttonsOf($('msgs'))) press(button, button.dataset.k === chosen.id);
  $('rates').innerHTML = rateRows(chosen);
  numberNotes($('rates'));
}

export function startBandwidth(): void {
  $('msgs').innerHTML = MESSAGES.map(
    ({ id, text }) => `<button type="button" data-k="${id}">${capital(text)}</button>`,
  ).join('');
  onButton($('msgs'), (button) => {
    chosen = MESSAGES.find(({ id }) => id === button.dataset.k) ?? chosen;
    show();
  });
  show();
}
