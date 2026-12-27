// The buttons around the map and the race.
import { flyToTarget } from '../../map/camera.ts';
import { measureMapPanels } from '../../map/names.ts';
import { drawCard } from '../card.ts';
import { isWeather, setMode, setPair, setView, setWeather, toggleRadio, toggleSatellites } from '../choose.ts';
import { $, save, wide } from '../dom.ts';
import { nextSpeed, togglePlay } from '../playback.ts';
import { drawRace } from '../race.ts';
import { S } from '../state.ts';
import { closest, focusOn, onClick } from './event.ts';

/** Turns the route around. While the visitor picks a new one, its first city becomes the second. */
function swap(): void {
  setPair(S.b, S.pick && S.pick !== S.b ? S.pick : S.a);
}

/** Opens or closes the drawer with the rarely used controls on narrow windows. */
function toggleDrawer(): void {
  const drawer = $('xtra');
  drawer.hidden = !drawer.hidden;
  $('opt').setAttribute('aria-expanded', String(!drawer.hidden));
  // The style sheet places the map above the race panel and needs its height.
  $('hero').style.setProperty('--fh', `${$('foot').offsetHeight}px`);
}

/** The race as thin lines or as a view from the side. On wide windows there is no room for that beside the open card. */
function toggleSideView(): void {
  S.sideView = !S.sideView;
  save('deep', Number(S.sideView));
  if (S.sideView && S.details && wide.matches) {
    S.details = false;
    drawCard();
  }
  drawRace();
  measureMapPanels();
  if (wide.matches) flyToTarget(500);
}

/** The weather buttons under the map (wx) and above the table of times (wxt). */
function weatherButtons(group: string): void {
  onClick(group, (event) => {
    const weather = closest(event, 'button')?.dataset.k;
    if (!isWeather(weather)) return;
    setWeather(weather);
    focusOn(`#${group} [data-k=${weather}]`);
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
  onClick('opt', toggleDrawer);
  onClick('more', toggleSideView);
  weatherButtons('wx');
  weatherButtons('wxt');
}
