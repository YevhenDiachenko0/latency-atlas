// The card beside the map: weather, details, parts of the world and the routes in its lists.
import { frame } from '../../map/camera.ts';
import { measureUI } from '../../map/network.ts';
import { card } from '../card.ts';
import { isWeather, setPair, setWeather, showPair } from '../choose.ts';
import { $, wide } from '../dom.ts';
import { drawJourney } from '../race.ts';
import { type Region, S } from '../state.ts';
import { closest, focusOn, onClick } from './event.ts';
import { toStage } from './jump.ts';

/** Shows or hides the details. On wide windows there is no room for them beside the side view of the race. */
function toggleDetails(): void {
  S.det = !S.det;
  if (S.det && S.deep && wide.matches) {
    S.deep = false;
    drawJourney();
  }
  card();
  const box = $('card');
  const heading = S.det && wide.matches ? box.querySelector<HTMLElement>('.deep h3') : null;
  if (heading) {
    heading.tabIndex = -1;
    box.scrollTop += heading.getBoundingClientRect().top - box.getBoundingClientRect().top - 14;
    heading.focus({ preventScroll: true });
  } else {
    box.scrollTop = 0;
    focusOn('#det');
  }
  measureUI();
  frame(500);
}

const REGIONS: Region[] = ['world', 'us', 'eu', 'asia'];
function showRegion(name: string | undefined): void {
  const region = REGIONS.find((id) => id === name);
  if (!region) return;
  S.region = region;
  card();
  frame(1100);
  focusOn(`#regs [data-g=${region}]`);
}

/** The new route has its own card, so the keyboard goes to the button that is on every card. */
function goToMap(): void {
  toStage();
  if (wide.matches) focusOn('#det');
}

function click(event: Event): void {
  if (closest(event, '#det')) toggleDetails();
  showRegion(closest(event, '[data-g]')?.dataset.g);
  // A city in the list of arrival times, or a radio link.
  const city = closest(event, '[data-to]')?.dataset.to;
  const pair = closest(event, '[data-p]')?.dataset.p;
  if (city) setPair(S.a, city);
  if (pair) showPair(pair);
  if (city || pair) goToMap();
}

export function cardInput(): void {
  onClick('card', click);
  $('card').addEventListener('change', ({ target }) => {
    if (!(target instanceof HTMLInputElement) || target.name !== 'sc' || !isWeather(target.value)) return;
    const { id, value } = target;
    setWeather(value);
    focusOn(`#${id}`);
  });
}
