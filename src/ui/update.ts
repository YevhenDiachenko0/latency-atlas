// Works out what the map has to show for the choice of the visitor (solve), and brings the whole page up to date (update).
import { DATA } from '../data/index.ts';
import { frame } from '../map/camera.ts';
import { measureUI } from '../map/names.ts';
import { ang } from '../model/geometry.ts';
import { at, EDGES, linkRoute, route, SCEN, straight, straightRoute, works } from '../model/routes.ts';
import { satPath, satStats } from '../model/satellites.ts';
import type { LinkRoute, Medium, Mode, Route, WeatherId } from '../types.ts';
import { writeAddress } from './address.ts';
import { ideal } from './card/ideal.ts';
import { card } from './card.ts';
import { $, calm, press } from './dom.ts';
import { hideTip } from './input/tip.ts';
import { restartClock, showSlowness } from './playback.ts';
import { drawJourney } from './race.ts';
import { type Hit, live, type RadioResult, S, type ShockResult, type TradeResult, type View } from './state.ts';
import { showCity, showHint, showStatus, showSummary } from './status.ts';

// ---------- what the map has to show
/** The weather that counts. Without the radio layer only cables are left, whatever the weather. */
export const wx = (): WeatherId => (S.air ? S.sc : 'both');

/** The direct radio link that physics would allow where none is known. */
function wish(a: string, b: string): Route | null {
  const dream = ideal(a, b);
  return dream ? straightRoute(dream.k, a, b, dream.ms) : null;
}
/** This weather would stop that link too. */
export function wishDead(wish: Route): boolean {
  return !works(wish.legs[0], SCEN[S.sc]);
}

function solveTrade(): TradeResult {
  const { a, b } = S;
  const glass = route(a, b, 'both');
  const fastest = route(a, b, wx());
  const clear = route(a, b, S.air ? 'clear' : 'both');
  const best = !fastest.air || Math.abs(fastest.ms - glass.ms) < 1e-9 ? glass : fastest;
  const sat = S.sats ? satStats(a, b) : null;
  const dream = S.air ? wish(a, b) : null;
  const cut = S.air && clear.legs.some((l) => !works(l.E, SCEN[wx()]));
  return {
    mode: 'trade',
    T: Math.max(glass.ms, sat?.ms ?? 0, best.ms, dream?.ms ?? 0),
    light: straight(a, b),
    best,
    clear,
    glass,
    sat,
    live: sat ? satPath(a, b) : null,
    first: null,
    hand: null,
    wish: dream,
    dead: cut ? clear : null,
  };
}
/** The medium that carries a message for most of the time. */
export function mainMedium(r: LinkRoute): Medium {
  const time = new Map<Medium, number>();
  for (const l of r.legs) time.set(l.m, (time.get(l.m) ?? 0) + l.ms);
  return [...time].sort((p, q) => q[1] - p[1])[0][0];
}
function solveShock(): ShockResult {
  const hits = DATA.cities
    .filter((c) => c.id !== S.a)
    .map((c): Hit => {
      const r = route(S.a, c.id, wx());
      return { id: c.id, r, kind: mainMedium(r) };
    })
    .sort((p, q) => p.r.ms - q.r.ms);
  return { mode: 'shock', T: hits[hits.length - 1].r.ms, hits };
}
const RADIO_CLOCK = 60;
function solveRadio(): RadioResult {
  const links = EDGES.filter((E) => E.m !== 'fib' || E.hy);
  return { mode: 'radio', T: RADIO_CLOCK, air: links.map((E, i) => ({ ...linkRoute(E), o: i * 7.3 })) };
}
/** Works out live.R from the choice of the visitor. */
export function solve(): void {
  S.arr = 0;
  S.freeze = 0;
  if (S.mode === 'trade') live.R = solveTrade();
  else live.R = S.mode === 'shock' ? solveShock() : solveRadio();
}
// ---------- the page after a choice

/** Two cities this far apart, in radians, hardly fit on one side of the globe. It's about 140 degrees. */
const TOO_FAR_FOR_GLOBE = 2.45;
/** The globe would hide half of the route between the two cities. */
export const farApart = (): boolean => S.mode === 'trade' && ang(at(S.a), at(S.b)) > TOO_FAR_FOR_GLOBE;

/** Shows the view that was last chosen in this mode, except where the globe would hide half of the story. */
export function chooseView(): void {
  // With reduced motion the globe doesn't turn to the far side, so the flat map shows the whole spread of the news.
  const usual: View = S.mode === 'shock' && calm ? 0 : 1;
  const suggested = farApart() ? 0 : (S.views[S.mode] ?? usual);
  S.view = S.over ?? suggested;
  press($('v-map'), S.view === 0);
  press($('v-globe'), S.view === 1);
}

const MODES: Mode[] = ['trade', 'shock', 'radio'];

function showButtons(): void {
  document.body.dataset.mode = S.mode;
  for (const mode of MODES) press($(`m-${mode}`), S.mode === mode);
  press($('sats'), S.sats);
  press($('rad'), S.air);
  const tooShort = S.mode === 'trade' && !satStats(S.a, S.b);
  $('sats').classList.toggle('dim', tooShort);
  $('sats').title = tooShort
    ? 'We compare satellites only on routes over 1,000 km'
    : 'Simulated, so they never count as the fastest route.';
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
  card();
  showStatus();
  showSlowness();
  showSummary();
  drawJourney();
  measureUI();
  live.dirty = true;
}

/** Shows a change that keeps the route, such as other weather. The camera and the clock stay as they are. */
export function refresh(): void {
  show();
  writeAddress(false);
}

/** Shows other cities or another mode: the card and the clock start from the beginning, and the camera flies there. */
export function update(): void {
  show();
  hideTip();
  $('card').scrollTop = 0;
  restartClock();
  S.own = false;
  S.far = false;
  frame(1500);
  writeAddress(live.booted);
}
