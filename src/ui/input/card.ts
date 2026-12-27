// The card with the sources and the details: it opens and closes, and holds parts of the world and the routes in its lists.
import { flyToTarget } from '../../map/camera.ts';
import { measureMapPanels } from '../../map/names.ts';
import { drawCard } from '../card.ts';
import { setPair, showPair } from '../choose.ts';
import { $, wide } from '../dom.ts';
import { drawRace } from '../race.ts';
import { live, type Panel, type Region, S } from '../state.ts';
import { closest, focusOn, onClick } from './event.ts';

export const cardIsOpen = (): boolean => S.panel !== null;
/** On narrow windows the card covers most of the map. */
const isSheet = (): boolean => cardIsOpen() && !wide.matches;

/** Shows one part of the card, or closes it. On wide windows the map makes room for it. There is no room beside the side view of the race. */
function showCard(panel: Panel | null): void {
  const before = S.panel;
  S.panel = panel;
  if (panel && S.sideView && wide.matches) {
    S.sideView = false;
    drawRace();
  }
  drawCard();
  $('card').scrollTop = 0;
  // The keyboard goes into the card, and back to the button that opened it.
  if (panel) focusOn('#card');
  else focusOn(before === 'details' && S.mode === 'trade' ? '#info' : '#sources');
  if (!wide.matches) return;
  measureMapPanels();
  live.dirty = true;
  if (!panel || !before) flyToTarget(500);
}
export const closeCard = (): void => showCard(null);
/** The button of a part that is open closes the card. */
function toggle(panel: Panel): void {
  const open = $(panel === 'details' ? 'info' : 'sources').getAttribute('aria-expanded') === 'true';
  showCard(open ? null : panel);
}
function showPart(name: string | undefined): void {
  if (name !== 'sources' && name !== 'details') return;
  showCard(name);
  focusOn(`#card [data-panel=${name}]`);
}

const REGIONS: Region[] = ['world', 'us', 'eu', 'asia'];
function showRegion(name: string | undefined): void {
  const region = REGIONS.find((id) => id === name);
  if (!region) return;
  S.region = region;
  if (isSheet()) closeCard();
  else drawCard();
  flyToTarget(1100);
  focusOn(`#regs [data-g=${region}]`);
}

/** Shows another route from a list of the card. On narrow windows the map comes back into view. */
function showRoute(city: string | undefined, pair: string | undefined): void {
  if (!city && !pair) return;
  if (isSheet()) S.panel = null;
  if (city) setPair(S.a, city);
  if (pair) showPair(pair);
  // The new route has its own card, so the keyboard goes to a button that is always there.
  focusOn(S.panel ? '#card' : '#sources');
}

function click(event: Event): void {
  if (closest(event, '.close')) closeCard();
  showPart(closest(event, '[data-panel]')?.dataset.panel);
  showRegion(closest(event, '[data-g]')?.dataset.g);
  // A city in the list of arrival times, or a radio link.
  showRoute(closest(event, '[data-to]')?.dataset.to, closest(event, '[data-p]')?.dataset.p);
}

export function cardInput(): void {
  onClick('card', click);
  onClick('sources', () => toggle('sources'));
  onClick('info', () => toggle('details'));
  // A tap beside the sheet closes it. Everything there is inert, so the tap lands on the frame around it.
  onClick('hero', (event) => {
    if (isSheet() && event.target === event.currentTarget) closeCard();
  });
}
