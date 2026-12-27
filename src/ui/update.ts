// Works out what the map has to show for the choice of the visitor (solve), and brings the whole page up to date (update).

import { DATA } from '../data/index.ts';
import { flyToTarget } from '../map/camera.ts';
import { measureMapPanels } from '../map/names.ts';
import { angleBetween } from '../model/geometry.ts';
import {
  allLinks,
  lightRoute,
  linkRoute,
  mainMedium,
  pointOf,
  route,
  straightRoute,
  WEATHERS,
  works,
} from '../model/routes.ts';
import { satellitePath, satelliteStats } from '../model/satellites.ts';
import type { Mode, Route } from '../types.ts';
import { writeAddress } from './address.ts';
import { idealLink } from './card/ideal.ts';
import { drawCard } from './card.ts';
import { $, calm, press, wide } from './dom.ts';
import { hideTip } from './input/tip.ts';
import { restartClock, showSlowness } from './playback.ts';
import { drawRace } from './race.ts';
import { type Hit, live, type RadioResult, S, type ShockResult, type TradeResult, type View } from './state.ts';
import { showCity, showHint, showProgress, showStatus, showSummary } from './status.ts';

// ---------- what the map has to show
/** The direct radio link that physics would allow where none is known. */
function wish(a: string, b: string): Route | null {
  const dream = idealLink(a, b);
  return dream ? straightRoute(dream.k, a, b, dream.ms) : null;
}
/** This weather would stop that link too. */
export function wishBlocked(wish: Route): boolean {
  return !works(wish.legs[0], WEATHERS[S.weather]);
}

function solveTrade(): TradeResult {
  const { a, b } = S;
  const glass = route(a, b, 'both');
  const fastest = route(a, b, S.weather);
  const clear = route(a, b, 'clear');
  const best = !fastest.air || Math.abs(fastest.ms - glass.ms) < 1e-9 ? glass : fastest;
  const light = lightRoute(a, b);
  const sat = S.theory ? satelliteStats(a, b) : null;
  const dream = S.theory ? wish(a, b) : null;
  const cut = clear.legs.some((l) => !works(l.E, WEATHERS[S.weather]));
  return {
    mode: 'trade',
    T: Math.max(light.ms, sat?.ms ?? 0, dream?.ms ?? 0, S.actual ? Math.max(glass.ms, best.ms) : 0),
    light,
    best,
    clear,
    glass,
    sat,
    live: sat ? satellitePath(a, b) : null,
    first: null,
    hand: null,
    wish: dream,
    dead: cut ? clear : null,
  };
}
function solveShock(): ShockResult {
  const hits = DATA.cities
    .filter((c) => c.id !== S.a)
    .map((c): Hit => {
      const r = route(S.a, c.id, S.weather);
      return { id: c.id, r, kind: mainMedium(r) };
    })
    .sort((p, q) => p.r.ms - q.r.ms);
  return { mode: 'shock', T: hits[hits.length - 1].r.ms, hits };
}
const RADIO_CLOCK = 60;
function solveRadio(): RadioResult {
  const links = allLinks.filter((E) => E.m !== 'fib' || E.hy);
  return { mode: 'radio', T: RADIO_CLOCK, air: links.map((E, i) => ({ ...linkRoute(E), o: i * 7.3 })) };
}
/** Works out live.R from the choice of the visitor. */
export function solve(): void {
  S.arrivedAt = 0;
  S.slowLeft = 0;
  if (S.mode === 'trade') live.R = solveTrade();
  else live.R = S.mode === 'shock' ? solveShock() : solveRadio();
}
// ---------- the page after a choice

/** Two cities this far apart, in radians, hardly fit on one side of the globe. It's about 140 degrees. */
const TOO_FAR_FOR_GLOBE = 2.45;
/** The globe would hide half of the route between the two cities. */
export const farApart = (): boolean =>
  S.mode === 'trade' && angleBetween(pointOf(S.a), pointOf(S.b)) > TOO_FAR_FOR_GLOBE;

/** Shows the view that was last chosen in this mode, except where the globe would hide half of the story. */
export function chooseView(): void {
  // With reduced motion the globe doesn't turn to the far side, so the flat map shows the whole spread of the news.
  const usual: View = S.mode === 'shock' && calm ? 0 : 1;
  const suggested = farApart() ? 0 : (S.views[S.mode] ?? usual);
  S.view = S.viewOfPair ?? suggested;
  press($('v-map'), S.view === 0);
  press($('v-globe'), S.view === 1);
}

const MODES: Mode[] = ['trade', 'shock', 'radio'];

function showButtons(): void {
  document.body.dataset.mode = S.mode;
  for (const mode of MODES) press($(`m-${mode}`), S.mode === mode);
  press($('actual'), S.actual);
  press($('theory'), S.theory);
  $('short').hidden = satelliteStats(S.a, S.b) !== null;
}

/** Works out and shows everything that depends on S. */
function show(): void {
  S.pick = null;
  chooseView();
  solve();
  showHint();
  showCity('from', S.a);
  showCity('to', S.b);
  showButtons();
  drawCard();
  showStatus();
  showSlowness();
  showSummary();
  drawRace();
  showProgress(null);
  measureMapPanels();
  live.dirty = true;
}

/** Shows a change that keeps the route, such as other weather. The clock stays as it is. */
export function refresh(): void {
  const before = $('foot').offsetHeight;
  show();
  // A new lane makes the panel higher. On a narrow window it could cover a city, so the camera looks again.
  if (!wide.matches && !S.turnedByHand && $('foot').offsetHeight !== before) flyToTarget(live.flight ? 1500 : 500);
  writeAddress(false);
}

/** Shows other cities or another mode: the card and the clock start from the beginning, and the camera flies there. */
export function update(): void {
  show();
  hideTip();
  $('card').scrollTop = 0;
  restartClock();
  S.turnedByHand = false;
  S.farSide = false;
  flyToTarget(1500);
  writeAddress(live.booted);
}
