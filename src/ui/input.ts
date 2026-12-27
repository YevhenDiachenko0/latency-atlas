// Connects all controls of the map. Each part has a module of its own in input/.
import { readAddress } from './address.ts';
import { startMode, unpick } from './choose.ts';
import { buttonInput } from './input/buttons.ts';
import { cardInput } from './input/card.ts';
import { jumpInput } from './input/jump.ts';
import { mapInput } from './input/map.ts';
import { sliderInput } from './input/slider.ts';
import { closeMenu, menuInput } from './picker.ts';
import { S } from './state.ts';
import { update } from './update.ts';

export { toStage } from './input/jump.ts';

/** Somebody went back in the history or typed another address. */
function followAddress(): void {
  const before = S.mode;
  if (!readAddress()) return;
  closeMenu(false);
  if (S.mode !== before) startMode();
  update();
}

/** Escape closes the menu, or gives up a route after its first city. */
function giveUp(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  if (S.menu) closeMenu();
  else unpick();
}

export function inputs(): void {
  mapInput();
  buttonInput();
  menuInput();
  sliderInput();
  cardInput();
  jumpInput();
  addEventListener('hashchange', followAddress);
  addEventListener('keydown', giveUp);
}
