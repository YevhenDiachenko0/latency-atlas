// Connects all controls of the map. Each part has a module of its own in input/.
import { readAddress } from './address.ts';
import { startMode, unpick } from './choose.ts';
import { aboutInput, aboutIsOpen, closeAbout } from './input/about.ts';
import { buttonInput } from './input/buttons.ts';
import { cardInput, cardIsOpen, closeCard } from './input/card.ts';
import { closeDrawer, drawerIsOpen } from './input/drawer.ts';
import { mapInput } from './input/map.ts';
import { sliderInput } from './input/slider.ts';
import { hideTip } from './input/tip.ts';
import { closeMenu, menuInput } from './picker.ts';
import { S } from './state.ts';
import { update } from './update.ts';

/** Somebody went back in the history or typed another address. */
function followAddress(): void {
  const before = S.mode;
  if (aboutIsOpen()) closeAbout();
  if (!readAddress()) return;
  closeMenu(false);
  if (S.mode !== before) startMode();
  update();
}

/** Escape closes what lies on the map, or gives up a route after its first city. */
function giveUp(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  hideTip();
  if (S.menu) closeMenu();
  else if (aboutIsOpen()) closeAbout();
  else if (drawerIsOpen()) closeDrawer();
  else if (S.pick) unpick();
  else if (cardIsOpen()) closeCard();
}

export function connectInputs(): void {
  mapInput();
  buttonInput();
  menuInput();
  sliderInput();
  cardInput();
  aboutInput();
  addEventListener('hashchange', followAddress);
  addEventListener('keydown', giveUp);
}
