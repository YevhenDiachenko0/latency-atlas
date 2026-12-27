// The card with the details. Each mode has its own: one route, news that spreads, or all radio links.
// A button opens it: beside the map, or on narrow windows as a sheet that slides over the map.
import { radioCard } from './card/radio.ts';
import { shockCard } from './card/shock.ts';
import { tradeCard } from './card/trade.ts';
import { routesInAllWeather, weatherButtons } from './card/weather.ts';
import { $, wide } from './dom.ts';
import { live, S } from './state.ts';

/** While a sheet is open, the keyboard and the screen reader stay in it. */
export function keepBehind(open: boolean): void {
  for (const part of document.querySelectorAll<HTMLElement>('#stage,#head,#foot')) part.inert = open;
}

/** Draws the card and the weather buttons from live.R. */
export function drawCard(): void {
  const { R } = live;
  $('card').classList.toggle('open', S.details);
  $('info').setAttribute('aria-expanded', String(S.details));
  keepBehind(S.details && !wide.matches);
  $('wx').innerHTML = weatherButtons();
  if (R.mode === 'trade') $('card').innerHTML = tradeCard(R, routesInAllWeather());
  else if (R.mode === 'shock') $('card').innerHTML = shockCard(R);
  else if (R.mode === 'radio') $('card').innerHTML = radioCard(R);
}
