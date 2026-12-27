// The card with the sources and the details. Each mode has its own: one route, news that spreads, or all radio links.
// It's closed until a button opens it: beside the map, or on narrow windows as a sheet that slides over the map.
import { weatherButtons } from '../text/answer.ts';
import { joinUnits } from '../text/format.ts';
import type { Answer } from './card/parts.ts';
import { radioAnswer, radioCard } from './card/radio.ts';
import { shockAnswer, shockCard } from './card/shock.ts';
import { tradeAnswer, tradeCard } from './card/trade.ts';
import { $, wide } from './dom.ts';
import { live, type Panel, type Result, S } from './state.ts';

/** The main number of a result and the sentence below it. Both stand under the cities all the time. */
export function answerOf(R: Result): Answer | null {
  if (R.mode === 'trade') return tradeAnswer(R);
  if (R.mode === 'shock') return shockAnswer(R);
  return R.mode === 'radio' ? radioAnswer(R) : null;
}

function cardOf(R: Result, open: Panel): string {
  if (R.mode === 'trade') return tradeCard(R, open);
  if (R.mode === 'shock') return shockCard(R);
  return R.mode === 'radio' ? radioCard(R) : '';
}

/** While a sheet or the lines about the site lie over the map, the keyboard and the screen reader stay in them. */
export function keepBehind(): void {
  const isOpen = (id: string): boolean => $(id).classList.contains('open');
  const open = isOpen('credit') || (isOpen('card') && !wide.matches);
  for (const part of document.querySelectorAll<HTMLElement>('.skip,#stage,#head,#foot')) part.inert = open;
}

/** Draws the card and the weather buttons from live.R. */
export function drawCard(): void {
  const { panel } = S;
  // Only a route has details. Everything else stands behind the button beside the main number.
  const onlyPart = live.R.mode !== 'trade';
  $('card').classList.toggle('open', panel !== null);
  $('sources').setAttribute('aria-expanded', String(panel === 'sources' || (onlyPart && panel !== null)));
  $('info').setAttribute('aria-expanded', String(panel === 'details'));
  $('info').hidden = onlyPart;
  keepBehind();
  $('wx').innerHTML = weatherButtons(S.weather);
  // The closed card keeps its text, which nobody sees. The page of a major route comes with its sources there.
  if (panel) $('card').innerHTML = joinUnits(cardOf(live.R, panel));
}
