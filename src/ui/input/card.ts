// The card with the details: it opens and closes, and holds the weather, parts of the world and the routes in its lists.
import { flyToTarget } from '../../map/camera.ts';
import { measureMapPanels } from '../../map/names.ts';
import { isWeather } from '../../model/routes.ts';
import { drawCard } from '../card.ts';
import { setPair, setWeather, showPair } from '../choose.ts';
import { $, wide } from '../dom.ts';
import { drawRace } from '../race.ts';
import { type Region, S } from '../state.ts';
import { closest, focusOn, onClick } from './event.ts';

export const cardIsOpen = (): boolean => S.details;
/** On narrow windows the card covers most of the map. */
const isSheet = (): boolean => S.details && !wide.matches;

/** Shows or hides the card. On wide windows the map makes room for it. There is no room beside the side view of the race. */
function showCard(open: boolean): void {
  S.details = open;
  if (open && S.sideView && wide.matches) {
    S.sideView = false;
    drawRace();
  }
  drawCard();
  $('card').scrollTop = 0;
  focusOn(open ? '#card' : '#info');
  if (!wide.matches) return;
  measureMapPanels();
  flyToTarget(500);
}
export const closeCard = (): void => showCard(false);

const REGIONS: Region[] = ['world', 'us', 'eu', 'asia'];
function showRegion(name: string | undefined): void {
  const region = REGIONS.find((id) => id === name);
  if (!region) return;
  S.region = region;
  drawCard();
  flyToTarget(1100);
  focusOn(`#regs [data-g=${region}]`);
}

/** Shows another route from a list of the card. On narrow windows the map comes back into view. */
function showRoute(city: string | undefined, pair: string | undefined): void {
  if (!city && !pair) return;
  if (isSheet()) S.details = false;
  if (city) setPair(S.a, city);
  if (pair) showPair(pair);
  // The new route has its own card, so the keyboard goes to a button that is always there.
  focusOn(S.details ? '#card' : '#info');
}

function click(event: Event): void {
  if (closest(event, '#det')) closeCard();
  showRegion(closest(event, '[data-g]')?.dataset.g);
  // A city in the list of arrival times, or a radio link.
  showRoute(closest(event, '[data-to]')?.dataset.to, closest(event, '[data-p]')?.dataset.p);
}

export function cardInput(): void {
  onClick('card', click);
  onClick('info', () => showCard(!S.details));
  // A tap beside the sheet closes it.
  document.addEventListener('pointerdown', (event) => {
    if (!isSheet() || closest(event, '#card')) return;
    event.preventDefault();
    closeCard();
  });
  $('card').addEventListener('change', ({ target }) => {
    if (!(target instanceof HTMLInputElement) || target.name !== 'sc' || !isWeather(target.value)) return;
    const { id, value } = target;
    setWeather(value);
    focusOn(`#${id}`);
  });
}
