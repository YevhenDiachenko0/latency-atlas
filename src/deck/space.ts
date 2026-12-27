// Satellites against the best route we know, for an extra delay that the visitor chooses.
import { city, route } from '../model/routes.ts';
import { satelliteStats, satelliteTimes } from '../model/satellites.ts';
import { escapeHtml, formatTime, isApproximate, labeledTime } from '../text/format.ts';
import { MAP } from '../text/pages.ts';
import type { LinkRoute, Medium } from '../types.ts';
import { buttonsOf, onButton } from '../ui/buttons.ts';
import { $, press, sayLater } from '../ui/dom.ts';

/** Pairs of cities that the section shows as examples. */
const EXAMPLES = ['lon-jnb', 'nyc-tyo', 'nyc-lon', 'chi-nyc'];
/** Extra delay on a Starlink home connection, in ms. */
const HOME_DELAY = 7.5;
/** Largest extra delay of the slider, in ms. */
const LONGEST_DELAY = 20;
/** Colors for a light background, and the words for each medium. */
const COLOR: Record<Medium, string> = { mw: '#c81e54', hf: '#a8480a', fib: '#0a5c93' };
const MIXED = `repeating-linear-gradient(90deg,${COLOR.fib} 0 9px,${COLOR.mw} 9px 14px)`;
const WORD: Record<Medium, string> = { mw: 'tower', hf: 'shortwave', fib: 'cable' };

const slider = $('lag', HTMLInputElement);
/** The delay that the visitor has chosen, in ms. */
export const extraDelay = (): number => Number(slider.value);

/** Lasers of the satellites: 0 aims at any satellite, 1 keeps a fixed grid. */
let aim: 0 | 1 = 0;
export const laserAim = (): 0 | 1 => aim;

/** One-way times of a pair in ms: over satellites with free lasers and with a fixed grid, and on our best route. */
interface Rivals {
  free: number;
  grid: number;
  ground: number;
}
let allPairs: Rivals[] | null = null;
function rivals(): Rivals[] {
  allPairs ??= Object.entries(satelliteTimes).map(([pair, [free, , , grid]]) => {
    const [a, b] = pair.split('-');
    return { free, grid, ground: route(a, b, 'clear').ms };
  });
  return allPairs;
}
/** How many pairs of cities would be faster by satellite with this extra delay. */
const satelliteWins = (delay: number): number =>
  rivals().filter(({ free, grid, ground }) => (aim ? grid : free) + delay < ground).length;

const whole = (n: number): string => n.toLocaleString('en-GB');

function byWhat(r: LinkRoute): string {
  const words = r.legs.map((leg) => (leg.E.hy ? 'cable and radio' : WORD[leg.m]));
  return `by ${[...new Set(words)].join(' and ')}`;
}

/** How far the satellites are ahead of the best route, or behind it. */
function difference(ground: LinkRoute, satellite: number): string {
  const ahead = ground.ms - satellite;
  let sign = '';
  // The time on the ground may be an upper limit: then the satellites win by at most this much, or lose by at least this much.
  if (ground.lim) sign = ahead > 0 ? 'up to ' : 'at least ';
  else if (isApproximate(ground)) sign = 'about ';
  return `${sign}${formatTime(Math.abs(ahead))} ${ahead > 0 ? 'faster' : 'slower'}`;
}

interface Example {
  pair: string;
  a: string;
  b: string;
  ground: LinkRoute;
  /** Travel time over satellites, without the extra delay. */
  satellite: number;
  /** The longest time that this example can show. */
  longest: number;
}
function examples(): Example[] {
  return EXAMPLES.flatMap((pair) => {
    const [a, b] = pair.split('-');
    const times = satelliteStats(a, b);
    if (!times) return [];
    const ground = route(a, b, 'clear');
    const satellite = aim ? times.grid : times.ms;
    const longest = Math.max(ground.ms, satellite + LONGEST_DELAY, times.grid + LONGEST_DELAY);
    return [{ pair, a, b, ground, satellite, longest }];
  });
}

function duelRow({ pair, a, b, ground, satellite }: Example, delay: number, longest: number): string {
  const total = satellite + delay;
  const wins = total < ground.ms;
  const legs = ground.legs
    .map((leg) => `<i style="--f:${leg.ms / longest};background:${leg.E.hy ? MIXED : COLOR[leg.m]}"></i>`)
    .join('');
  const gap = wins ? `<i class="gap" style="--f:${(ground.ms - satellite - delay) / longest}"></i>` : '';
  return `<li class="${wins ? 'win' : ''}"><a href="${MAP}#${pair}">${escapeHtml(city[a].n)} to ${escapeHtml(city[b].n)}</a><span class="ld">${difference(ground, total)}</span><div><p>${legs}<b>${labeledTime(ground)}</b> ${byWhat(ground)}</p><p class="s"><i style="--f:${satellite / longest}"></i><i class="x" style="--f:${delay / longest}"></i>${gap}<b>${formatTime(total)}</b> by satellite, simulated</p></div></li>`;
}

const say = sayLater('wonsay');
/** Shows how much extra delay satellites can afford. After a choice of the visitor, screen readers hear the result. */
function satelliteDuel(chosen = false): void {
  const delay = extraDelay();
  $('lagv').textContent = delay ? `+${delay} ms` : 'none';
  slider.setAttribute('aria-valuetext', delay ? `${delay} ms` : 'none');
  slider.style.setProperty('--v', `${(delay * 100) / LONGEST_DELAY}%`);
  const atHome =
    delay === HOME_DELAY
      ? ''
      : ` With 7.5 ms of extra delay, roughly as on a Starlink home connection, it’s ${whole(satelliteWins(HOME_DELAY))}.`;
  $('won').innerHTML =
    `<b>${whole(satelliteWins(delay))}</b> <span>of ${whole(rivals().length)} city pairs more than 1,000 km apart would be faster by satellite in our simulation than on the best route we know.${atHome}</span>`;
  if (chosen) {
    say(
      `In our simulation ${whole(satelliteWins(delay))} of ${whole(rivals().length)} city pairs would be faster by satellite.`,
    );
  }
  const rows = examples();
  const longest = Math.max(...rows.map((row) => row.longest));
  $('duel').innerHTML = rows.map((row) => duelRow(row, delay, longest)).join('');
}

export function startSpace(): void {
  slider.oninput = () => satelliteDuel(true);
  onButton($('aim'), (chosen) => {
    aim = chosen.dataset.k === '1' ? 1 : 0;
    for (const button of buttonsOf($('aim'))) press(button, button === chosen);
    satelliteDuel(true);
  });
  satelliteDuel();
}
