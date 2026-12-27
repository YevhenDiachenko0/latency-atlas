// The choice of the weather, and what the weather does to the route.
import { city, route, SCEN, works } from '../../model/routes.ts';
import { esc, fmt, ico, num, pre, rough, tm, up } from '../../text/format.ts';
import { path } from '../../text/links.ts';
import type { LinkLeg, LinkRoute, Timed, WeatherId } from '../../types.ts';
import { live, S, type TradeResult } from '../state.ts';
import { bar } from './parts.ts';

const WEATHER: WeatherId[] = ['clear', 'rain', 'storm', 'both'];
/** The picture of each kind of weather in index.html. */
export const ICO: Record<WeatherId, string> = { clear: 'sun', rain: 'rain', storm: 'flare', both: 'both' };
const NAME: Record<WeatherId, string> = {
  clear: 'Clear sky',
  rain: 'Heavy rain',
  storm: 'Solar storm',
  both: 'Both at once',
};
const SHORT_NAME: Record<WeatherId, string> = { clear: 'Clear', rain: 'Rain', storm: 'Solar storm', both: 'Both' };
/** The words before a time as signs, because the buttons are small. */
const SIGN: Record<string, string> = { 'about ': '~', 'under ': '&lt;', '': '' };

/** The fastest route between the two cities in each kind of weather, in the order of the buttons. */
export const routesInAllWeather = (): LinkRoute[] => WEATHER.map((id) => route(S.a, S.b, S.air ? id : 'both'));

/** The four buttons above the map. With routes they also show the times. */
export function weatherButtons(routes?: LinkRoute[]): string {
  return WEATHER.map((id, i) => {
    const r = routes?.[i];
    const time = r ? `<b>${SIGN[pre(r)]}${num(up(r)).join(' ')}</b>` : '';
    return `<button type="button" data-k="${id}" aria-pressed="${id === S.sc}"><span>${ico(ICO[id], 'currentColor')}${SHORT_NAME[id]}</span>${time}</button>`;
  }).join('');
}

/** The same choice as a list on the card. With routes each row also shows the time and what carries the message. */
export function weatherList(routes?: LinkRoute[]): string {
  const longest = routes ? Math.max(...routes.map((r) => r.ms)) : 0;
  const rows = WEATHER.map((id, i) => {
    const r = routes?.[i];
    const time = r ? `<b>${tm(r)}</b><em>${bar(r, longest)}</em>` : '';
    return `<label class="row"><input type="radio" name="sc" id="sc-${id}" value="${id}" ${id === S.sc ? 'checked' : ''}>${ico(ICO[id], 'currentColor')}<span>${NAME[id]}</span>${time}</label>`;
  }).join('');
  const cableOnly = live.R.mode === 'trade' && !live.R.clear.air;
  const hint = cableOnly
    ? 'Weather doesn’t disturb the light in a cable.'
    : 'Worst case: rain blocks every tower, and a solar storm blocks all shortwave.';
  return `<fieldset class="${routes ? 'scen' : 'scen mini'}"><legend>Weather</legend>${rows}<p>${hint}</p></fieldset>`;
}

const isShortwave = (leg: LinkLeg): boolean => leg.m === 'hf';
/** A difference below this many ms counts as none. */
const SAME = 0.05;

/** How much longer the second time is than the first. If the first one is an upper limit, the loss is at least this. */
function slower(before: Timed, after: Timed): string {
  const loss = after.ms - before.ms;
  const digits = after.ms < 9.995 ? 2 : 1;
  const say = (ms: number) => (after.ms < 0.995 ? fmt(ms) : `${ms.toFixed(digits)} ms`);
  if (after.lim && !rough(after) && !before.lim) return `up to ${say(loss)}`;
  if (rough(before) || rough(after) || after.lim) return `about ${say(loss)}`;
  if (before.lim) return `at least ${say(Math.floor(loss * 10 ** digits + 1e-6) / 10 ** digits)}`;
  return say(loss);
}

/** How much longer the message from b back to a takes, if this weather stops its shortwave link. */
function lossOnTheWayBack(): string | null {
  if (works({ m: 'hf' }, SCEN[S.sc])) return null;
  const before = route(S.b, S.a, 'clear');
  if (!before.legs.some(isShortwave)) return null;
  const now = route(S.b, S.a, S.sc);
  return now.ms - before.ms > SAME ? slower(before, now) : null;
}

/** The weather leaves this route alone. */
function whyUnchanged({ clear }: TradeResult, short: boolean): string {
  if (S.sc === 'rain') {
    if (clear.legs.some(isShortwave))
      return 'Nothing changes. Shortwave passes through rain, because its waves are far longer than a raindrop.';
    return short ? 'Nothing changes. Rain doesn’t disturb the light in a cable.' : '';
  }
  const loss = lossOnTheWayBack();
  if (loss) {
    const from = esc(city[S.a].n);
    const to = esc(city[S.b].n);
    const none = `We know of no working shortwave link from ${from} to ${to}.`;
    return short
      ? `No change. ${none} The return trip now takes ${loss} longer.`
      : `Nothing changes. ${none} From ${to} to ${from} the message now takes ${loss} longer.`;
  }
  if (clear.air) return 'Nothing changes. A solar storm blocks shortwave, and this route uses none.';
  return short ? 'Nothing changes. Weather doesn’t disturb the light in a cable.' : '';
}

/** The weather has cut the usual route, and the message goes another way. */
function whyChanged({ clear, best }: TradeResult, short: boolean): string {
  const weather = SCEN[S.sc];
  const noTowers = !weather.mw && clear.legs.some((leg) => leg.m === 'mw' || leg.E.hy);
  const noShortwave = !weather.hf && clear.legs.some(isShortwave);
  const shortwaveHelps = !noShortwave && best.legs.some(isShortwave);
  const surelyTowers = clear.legs.some((leg) => leg.m === 'mw' || leg.E.hy === 1);

  let reason = 'The solar storm blocks shortwave';
  if (noTowers && noShortwave) reason = 'Rain blocks the towers and the storm blocks shortwave';
  else if (noTowers && shortwaveHelps) reason = 'Rain blocks the towers, but shortwave gets through';
  else if (noTowers && surelyTowers) reason = 'Heavy rain blocks the towers';
  else if (noTowers) reason = 'This line probably uses towers, and heavy rain blocks them';

  const almost = best.ms - clear.ms < SAME;
  const loss = `${slower(clear, best)} slower`;
  if (!short)
    return `<a href="#weather">${reason}</a>. The message now goes ${path(best)}, ${almost ? 'almost as fast as before' : loss}.`;
  let subject = 'Cable is';
  if (best.air) subject = shortwaveHelps ? 'The message is' : 'A mix of radio and cable is';
  return `${reason}. ${subject} ${almost ? 'almost as fast' : loss}.`;
}

/** What the chosen weather does to this pair of cities. The short form stands under the weather buttons, the long one on the card. */
export function why(short = false): string {
  const { R } = live;
  if (R.mode !== 'trade') return '';
  if (!S.air)
    return `Radio is off, so only cables are left.${short ? ' Weather doesn’t disturb the light inside them.' : ''}`;
  if (S.sc === 'clear') return '';
  return R.dead ? whyChanged(R, short) : whyUnchanged(R, short);
}
