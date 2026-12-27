// Buttons further down the page that show something on the map, and the way back from there.
import { isWeather, setMode, showPair } from '../choose.ts';
import { $, calm, wide } from '../dom.ts';
import { S } from '../state.ts';
import { showTimes } from '../times.ts';
import { update } from '../update.ts';
import { closest, onClick } from './event.ts';

const behavior: ScrollBehavior = calm ? 'auto' : 'smooth';

/** The link at the top of the map now leads back to the section that the visitor comes from. */
function offerWayBack(): void {
  const section = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('body>section');
  if (!section) return;
  const link = $('howto');
  const focused = document.activeElement;
  const { top } = section.getBoundingClientRect();
  link.textContent = 'Back to where you were';
  link.onclick = (event) => {
    event.preventDefault();
    link.onclick = null;
    link.textContent = 'How it works';
    scrollTo({ top: scrollY + section.getBoundingClientRect().top - top, behavior });
    if (focused instanceof HTMLElement && section.contains(focused)) focused.focus({ preventScroll: true });
  };
}

/**
 * Scrolls up to the map. Every place further down the page calls it with `true`.
 * The card calls it without, because on a wide window the card stands beside the map and nothing has to move.
 */
export function scrollToMap(fromBelow = false): void {
  if (!fromBelow && wide.matches) return;
  offerWayBack();
  $('hero').scrollIntoView({ behavior });
  $('stage').focus({ preventScroll: true });
}

/** A lesson about weather shows a route in this weather. The storm or rain begins when the map is in view. */
function showLesson(button: HTMLElement): void {
  const { pair, sc: weather } = button.dataset;
  if (!pair || !isWeather(weather)) return;
  showPair(pair);
  S.weather = weather;
  S.weatherSince = performance.now() + 700;
  update();
  showTimes();
  scrollToMap(true);
}

export function jumpInput(): void {
  for (const list of ['grid', 'duel', 'airlist', 'ledger', 'story']) {
    onClick(list, (event) => {
      const pair = closest(event, '[data-p]')?.dataset.p;
      if (!pair) return;
      showPair(pair);
      scrollToMap(true);
    });
  }
  onClick('airmap', () => {
    setMode('radio');
    scrollToMap(true);
  });
  document.addEventListener('click', (event) => {
    const button = closest(event, '.try');
    if (button) showLesson(button);
  });
}
