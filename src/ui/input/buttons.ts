// The buttons around the map and the race.
import { flyToTarget } from '../../map/camera.ts';
import { measureMapPanels } from '../../map/names.ts';
import { isWeather } from '../../model/routes.ts';
import { drawCard } from '../card.ts';
import { setMode, setPair, setView, setWeather, toggleRadio, toggleSatellites } from '../choose.ts';
import { $, save, wide } from '../dom.ts';
import { nextSpeed, togglePlay } from '../playback.ts';
import { drawRace } from '../race.ts';
import { live, S } from '../state.ts';
import { closest, focusOn, onClick } from './event.ts';

/** Turns the route around. While the visitor picks a new one, its first city becomes the second. */
function swap(): void {
  setPair(S.b, S.pick && S.pick !== S.b ? S.pick : S.a);
}

export const drawerIsOpen = (): boolean => !$('xtra').hidden;
/** Opens or closes the drawer with the controls that a visitor rarely needs. */
function openDrawer(open: boolean): void {
  $('xtra').hidden = !open;
  $('opt').setAttribute('aria-expanded', String(open));
}
export function closeDrawer(): void {
  openDrawer(false);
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

export function buttonInput(): void {
  onClick('swap', swap);
  onClick('m-trade', () => setMode('trade'));
  onClick('m-shock', () => setMode('shock'));
  onClick('m-radio', () => setMode('radio'));
  onClick('rad', toggleRadio);
  onClick('sats', toggleSatellites);
  onClick('v-map', () => setView(0));
  onClick('v-globe', () => setView(1));
  onClick('play', togglePlay);
  onClick('pace', nextSpeed);
  onClick('opt', () => openDrawer(!drawerIsOpen()));
  onClick('more', toggleSideView);
  weatherButtons();
  // A tap on the map closes the drawer.
  $('stage').addEventListener('pointerdown', () => openDrawer(false));
}
