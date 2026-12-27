// The choice of the weather, and what the weather does to the route.
import { city, route, WEATHERS, works } from '../../model/routes.ts';
import { escapeHtml, formatTime, iconSvg, isApproximate, labeledTime, WEATHER_ICONS } from '../../text/format.ts';
import type { LinkLeg, Timed, WeatherId } from '../../types.ts';
import { live, S, type TradeResult } from '../state.ts';
import { bar } from './parts.ts';

const WEATHER: WeatherId[] = ['clear', 'rain', 'storm', 'both'];
const NAME: Record<WeatherId, string> = {
  clear: 'Clear sky',
  rain: 'Heavy rain',
  storm: 'Solar storm',
  both: 'Rain and storm',
};

/** Four buttons with a picture each. Only the chosen one shows its name. */
export const weatherButtons = (): string =>
  WEATHER.map((id) => {
    const chosen = id === S.weather;
    const name = chosen ? `<span>${NAME[id]}</span>` : '';
    return `<button type="button" data-k="${id}" aria-pressed="${chosen}" aria-label="${NAME[id]}" title="${NAME[id]}">${iconSvg(WEATHER_ICONS[id])}${name}</button>`;
  }).join('');

/** The time and the parts of the fastest route in each kind of weather. */
export function timesInAllWeather(): string {
  const routes = WEATHER.map((id) => route(S.a, S.b, id));
  const longest = Math.max(...routes.map((r) => r.ms));
  const rows = routes.map((r, i) => {
    const id = WEATHER[i];
    return `<li${id === S.weather ? ' class="now"' : ''}>${iconSvg(WEATHER_ICONS[id])}<span>${NAME[id]}</span><b>${labeledTime(r)}</b><em aria-hidden="true">${bar(r, longest)}</em></li>`;
  });
  return `<ul class="skies">${rows.join('')}</ul>`;
}

/** What the times in bad weather assume, for the news and for all radio links. */
export const WORST_CASE: Record<WeatherId, string> = {
  clear: '',
  rain: 'Worst case: rain blocks every tower.',
  storm: 'Worst case: a solar storm blocks all shortwave.',
  both: 'Worst case: rain blocks every tower, and a solar storm blocks all shortwave.',
};
export const RADIO_IS_OFF = 'Radio is off, so only cables are left.';

const isShortwave = (leg: LinkLeg): boolean => leg.m === 'hf';
/** A difference below this many ms counts as none. */
const SAME = 0.05;

/** How much longer the second time is than the first. If the first one is an upper limit, the loss is at least this. */
function slower(before: Timed, after: Timed): string {
  const loss = after.ms - before.ms;
  const digits = after.ms < 9.995 ? 2 : 1;
  const say = (ms: number) => (after.ms < 0.995 ? formatTime(ms) : `${ms.toFixed(digits)} ms`);
  if (after.lim && !isApproximate(after) && !before.lim) return `up to ${say(loss)}`;
  if (isApproximate(before) || isApproximate(after) || after.lim) return `about ${say(loss)}`;
  if (before.lim) return `at least ${say(Math.floor(loss * 10 ** digits + 1e-6) / 10 ** digits)}`;
  return say(loss);
}

/** How much longer the message from b back to a takes, if this weather stops its shortwave link. */
function lossOnTheWayBack(): string | null {
  if (works({ m: 'hf' }, WEATHERS[S.weather])) return null;
  const before = route(S.b, S.a, 'clear');
  if (!before.legs.some(isShortwave)) return null;
  const now = route(S.b, S.a, S.weather);
  return now.ms - before.ms > SAME ? slower(before, now) : null;
}

/** The weather leaves this route alone. */
function whyUnchanged({ clear }: TradeResult): string {
  if (S.weather === 'rain') {
    if (clear.legs.some(isShortwave)) return 'Nothing changes. Shortwave passes through rain.';
    return 'Nothing changes. Rain doesn’t disturb the light in a cable.';
  }
  const loss = lossOnTheWayBack();
  if (loss) {
    const from = escapeHtml(city[S.a].n);
    const to = escapeHtml(city[S.b].n);
    return `No change. We know of no working shortwave link from ${from} to ${to}. The return trip now takes ${loss} longer.`;
  }
  if (clear.air) return 'Nothing changes. A solar storm blocks shortwave, and this route uses none.';
  return 'Nothing changes. Weather doesn’t disturb the light in a cable.';
}

/** The weather has cut the usual route, and the message goes another way. */
function whyChanged({ clear, best }: TradeResult): string {
  const weather = WEATHERS[S.weather];
  const noTowers = !weather.mw && clear.legs.some((leg) => leg.m === 'mw' || leg.E.hy);
  const noShortwave = !weather.hf && clear.legs.some(isShortwave);
  const surelyTowers = clear.legs.some((leg) => leg.m === 'mw' || leg.E.hy === 1);

  let reason = 'If the solar storm blocks shortwave';
  if (noTowers && noShortwave) reason = 'If rain and the solar storm block all radio';
  else if (noTowers && surelyTowers) reason = 'If heavy rain blocks the towers';
  else if (noTowers) reason = 'This line probably uses towers. If heavy rain blocks them';

  const almost = best.ms - clear.ms < SAME;
  const loss = `${slower(clear, best)} slower`;
  return `${reason}, ${best.air ? 'the message' : 'cable'} is ${almost ? 'almost as fast' : loss}.`;
}

/** More for the details: why nothing changes, or why the message still goes by radio in the rain. */
export function weatherReason(): string {
  const { R } = live;
  if (R.mode !== 'trade') return '';
  if (S.weather === 'rain' && R.best.legs.some(isShortwave))
    return 'Shortwave passes through rain, because its waves are far longer than a raindrop.';
  return R.dead ? '' : weatherEffect();
}

/** What the chosen weather does to this pair of cities. Empty in clear weather. */
export function weatherEffect(): string {
  const { R } = live;
  if (R.mode !== 'trade') return '';
  const clear = S.weather === 'clear';
  if (!S.radio) return clear ? RADIO_IS_OFF : `${RADIO_IS_OFF} Weather doesn’t disturb the light inside them.`;
  if (clear) return '';
  return R.dead ? whyChanged(R) : whyUnchanged(R);
}
