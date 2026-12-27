// The buttons around the map and the race.
import { flyToTarget } from '../../map/camera.ts';
import { measureMapPanels } from '../../map/names.ts';
import { isWeather } from '../../model/routes.ts';
import { DECK } from '../../text/pages.ts';
import type { MediumChoice } from '../../types.ts';
import { drawCard } from '../card.ts';
import { setMedium, setMode, setPair, setView, setWeather, toggleActual, toggleTheory } from '../choose.ts';
import { $, save, wide } from '../dom.ts';
import { lastPart } from '../last-place.ts';
import { nextSpeed, togglePlay } from '../playback.ts';
import { drawRace } from '../race.ts';
import { live, S } from '../state.ts';
import { cardIsOpen, closeCard } from './card.ts';
import { drawerIsOpen, openDrawer } from './drawer.ts';
import { closest, focusOn, onClick } from './event.ts';

/** Turns the route around. While the visitor picks a new one, its first city becomes the second. */
function swap(): void {
  setPair(S.b, S.pick && S.pick !== S.b ? S.pick : S.a);
}

/** The drawer and the card need the same corner of a wide window, so only one of them is open. */
function toggleDrawer(): void {
  if (cardIsOpen()) closeCard();
  openDrawer(!drawerIsOpen());
  focusOn('#opt');
}

/** The race as thin lines or as a view from the side. On wide windows there is no room for that beside the open card. */
function toggleSideView(): void {
  S.sideView = !S.sideView;
  save('deep', Number(S.sideView));
  if (S.sideView && S.panel && wide.matches) {
    S.panel = null;
    drawCard();
  }
  drawRace();
  measureMapPanels();
  // The names on the map keep away from the race.
  live.dirty = true;
  if (wide.matches) flyToTarget(500);
}

function weatherButtons(): void {
  onClick('wx', (event) => {
    const weather = closest(event, 'button')?.dataset.k;
    if (!isWeather(weather)) return;
    setWeather(weather);
    focusOn(`#wx [data-k=${weather}]`);
  });
}

const CHOICES: MediumChoice[] = ['all', 'mw', 'hf', 'fib'];
function kindButtons(): void {
  onClick('kind', (event) => {
    const medium = CHOICES.find((id) => id === closest(event, 'button')?.dataset.k);
    if (medium) setMedium(medium);
  });
}

/** "How it works" leads back to the part that the visitor read last. */
function wayToDeck(): void {
  if (DECK) $('howto', HTMLAnchorElement).href = DECK + lastPart();
}

export function buttonInput(): void {
  // Browsers may show a page again as they left it, so this comes with every visit.
  addEventListener('pageshow', wayToDeck);
  onClick('swap', swap);
  onClick('m-trade', () => setMode('trade'));
  onClick('m-shock', () => setMode('shock'));
  onClick('m-radio', () => setMode('radio'));
  onClick('actual', toggleActual);
  onClick('theory', toggleTheory);
  onClick('v-map', () => setView(0));
  onClick('v-globe', () => setView(1));
  onClick('play', togglePlay);
  onClick('pace', nextSpeed);
  onClick('opt', toggleDrawer);
  onClick('more', toggleSideView);
  weatherButtons();
  kindButtons();
  // A tap on the map closes the drawer.
  $('stage').addEventListener('pointerdown', () => openDrawer(false));
}
