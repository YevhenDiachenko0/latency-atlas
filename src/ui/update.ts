// Works out what the map has to show for the choice of the visitor (solve), and brings the whole page up to date (update).

import { DATA } from '../data/index.ts';
import { flyToTarget } from '../map/camera.ts';
import { measureMapPanels } from '../map/names.ts';
import { angleBetween } from '../model/geometry.ts';
import {
  allLinks,
  isChosen,
  kindsBetween,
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
import type { Link, Mode, Route } from '../types.ts';
import { writeAddress } from './address.ts';
import { buttonsOf } from './buttons.ts';
import { idealLink } from './card/ideal.ts';
import { drawCard } from './card.ts';
import { $, calm, press } from './dom.ts';
import { hideTip } from './input/tip.ts';
import { chosenRoute, mediumFor } from './medium.ts';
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

const isSame = (p: Route, q: Route): boolean => Math.abs(p.ms - q.ms) < 1e-9;

function solveTrade(): TradeResult {
  const { a, b } = S;
  // Without the real links there is nothing to choose from.
  const medium = S.actual ? mediumFor(a, b) : 'all';
  const glass = route(a, b, 'both');
  const chosen = chosenRoute(a, b, S.weather, medium);
  const clear = chosenRoute(a, b, 'clear', medium);
  const best = !chosen.air || isSame(chosen, glass) ? glass : chosen;
  const ofAll = route(a, b, S.weather);
  const cable = medium === 'all' || medium === 'fib' || best === glass ? glass : null;
  const light = lightRoute(a, b);
  const sat = S.theory && medium === 'all' ? satelliteStats(a, b) : null;
  const dream = S.theory ? wish(a, b) : null;
  const wanted = medium === 'all' || dream?.legs[0].m === medium ? dream : null;
  const cut = clear.legs.some((l) => !works(l.E, WEATHERS[S.weather]));
  return {
    mode: 'trade',
    a,
    b,
    weather: S.weather,
    medium,
    kinds: kindsBetween(a, b),
    T: Math.max(light.ms, sat?.ms ?? 0, wanted?.ms ?? 0, S.actual ? Math.max(cable?.ms ?? 0, best.ms) : 0),
    light,
    best,
    clear,
    glass,
    cable,
    fastest: isSame(ofAll, best) ? best : ofAll,
    sat,
    live: sat ? satellitePath(a, b) : null,
    first: null,
    hand: null,
    wish: wanted,
    dead: cut ? clear : null,
  };
}
function solveShock(): ShockResult {
  const hits = DATA.cities
    .filter((c) => c.id !== S.a)
    .map((c): Hit => {
      const r = chosenRoute(S.a, c.id);
      return { id: c.id, r, kind: mainMedium(r) };
    })
    .sort((p, q) => p.r.ms - q.r.ms);
  return { mode: 'shock', medium: S.medium, T: hits[hits.length - 1].r.ms, hits };
}
const RADIO_CLOCK = 60;
/** Only cables longer than this carry a dot, in km. A dot on each of 300 would be too much for the eye and for a phone. */
const LONG_CABLE = 5000;
const isCable = (link: Link): boolean => isChosen(link, 'fib');
/** Cables carry dots only where no radio is shown. A link with stops runs over other links, which have their own. */
const isMoving = (link: Link): boolean =>
  isCable(link) ? S.medium === 'fib' && !link.stops && link.geo > LONG_CABLE : true;
function solveRadio(): RadioResult {
  const links = allLinks.filter((link) => isChosen(link, S.medium));
  const moving = links.filter(isMoving).map((E, i) => ({ ...linkRoute(E), o: i * 7.3 }));
  return { mode: 'radio', medium: S.medium, T: RADIO_CLOCK, links, moving };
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

/** One button for each kind of link that these two cities have. The other modes have all kinds. */
function showKinds(): void {
  const { R } = live;
  if (!R.mode) return;
  const kinds: string[] = R.mode === 'trade' ? R.kinds : ['mw', 'hf', 'fib'];
  $('kind').hidden = !kinds.length;
  for (const button of buttonsOf($('kind'))) {
    const { k = '' } = button.dataset;
    press(button, k === R.medium);
    button.hidden = k !== 'all' && !kinds.includes(k);
    button.disabled = S.mode === 'trade' && !S.actual;
  }
}

function showButtons(): void {
  document.body.dataset.mode = S.mode;
  for (const mode of MODES) press($(`m-${mode}`), S.mode === mode);
  showKinds();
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
  // A new lane makes the panel higher. It could cover a city, so the camera looks again.
  if (!S.turnedByHand && $('foot').offsetHeight !== before) flyToTarget(live.flight ? 1500 : 500);
  writeAddress(false);
}

/** Shows other cities or another mode: the card and the clock start from the beginning, and the camera flies there. The choice becomes a step in the history, unless it comes from there. */
export function update(newStep = live.booted): void {
  show();
  hideTip();
  $('card').scrollTop = 0;
  restartClock();
  S.turnedByHand = false;
  S.farSide = false;
  flyToTarget(1500);
  writeAddress(newStep);
}
