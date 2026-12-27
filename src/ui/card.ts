// The card beside the map. Each mode has its own: one route, news that spreads, or all radio links.
import { radioCard } from './card/radio.ts';
import { shockCard } from './card/shock.ts';
import { tradeCard } from './card/trade.ts';
import { routesInAllWeather, weatherButtons } from './card/weather.ts';
import { $ } from './dom.ts';
import { live, S } from './state.ts';

export { ideal } from './card/ideal.ts';
export { clock } from './card/market.ts';
export { ICO, why } from './card/weather.ts';

/** Draws the card and the weather buttons above the map from live.R. */
export function card(): void {
  const { R } = live;
  $('card').classList.toggle('open', S.det);
  if (R.mode === 'trade') {
    const inAllWeather = routesInAllWeather();
    $('wx').innerHTML = weatherButtons(inAllWeather);
    $('card').innerHTML = tradeCard(R, inAllWeather);
    return;
  }
  $('wx').innerHTML = weatherButtons();
  if (R.mode === 'shock') $('card').innerHTML = shockCard(R);
  else if (R.mode === 'radio') $('card').innerHTML = radioCard(R);
}
