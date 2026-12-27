import { DATA } from '../data/index.ts';
import { frame } from '../map/camera.ts';
import { measureUI } from '../map/network.ts';
import { ang } from '../model/geometry.ts';
import { at, city, EDGES, linkRoute, route, SCEN, straight, straightRoute, works } from '../model/routes.ts';
import { satPath, satStats } from '../model/satellites.ts';
import { fmt, tm } from '../text/format.ts';
import { lead, path } from '../text/links.ts';
import type { LinkRoute, Medium, Route, WeatherId } from '../types.ts';
import { card, ideal, why } from './card.ts';
import { $, calm, save, wide } from './dom.ts';
import { hint, slowSay, tip } from './input.ts';
import { drawJourney } from './race.ts';
import { type Hit, live, type RadioResult, S, type ShockResult, type TradeResult } from './state.ts';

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
export function arrange() {
  // on narrow windows the map controls move into the race panel, and the rarely used ones into a drawer
  const n = !wide.matches;
  if (n) {
    $('jbar').append($('rad'), $('sats'), $('opt'));
    $('xtra').append($('view'), $('zoom'), $('pace'), $('more'));
  } else {
    $('tools').append($('rad'), $('sats'), $('view'), $('zoom'));
    $('jplay').append($('pace'));
    $('jbox').after($('more'));
  }
}
export function status() {
  // one line under the weather buttons: what happens now, in words
  const w = $('why');
  if (S.mode === 'radio') {
    w.textContent =
      S.sc === 'clear'
        ? 'Operators sell or announced every link shown here.'
        : {
            rain: 'Heavy rain blocks the towers. Shortwave and cable still work.',
            storm: 'A solar storm blocks shortwave. Towers and cable still work.',
            both: 'Rain blocks the towers and the storm blocks shortwave. Only cable still works.',
          }[S.sc];
    return;
  }
  if (S.mode === 'shock') {
    const l = live.R.hits[live.R.hits.length - 1],
      h = live.R.hits[Math.ceil(live.R.hits.length / 2) - 1];
    w.textContent = `Half of the ${live.R.hits.length} cities get the news in ${tm(h.r)}. The last is ${city[l.id].n}, after ${tm(l.r)}.`;
    return;
  }
  w.innerHTML = (
    why(true) ||
    (live.R.best.air
      ? `${((t) => t[0].toUpperCase() + t.slice(1))(path(live.R.best))}. ${((t) => t[0].toUpperCase() + t.slice(1))(lead(live.R.best, live.R.glass, live.R.glass.ms - live.R.best.ms))} faster than the best cable.`
      : 'By cable. We know of no working radio link with a published time on this route.')
  ).replace(/(\d) (?=[mµn]s\b)/g, '$1&nbsp;');
}
export function autoView() {
  // the view last chosen in this mode, except where the globe would hide half the story
  const far = S.mode === 'trade' && ang(at(S.a), at(S.b)) > 2.45,
    own = S.mode === 'shock' && calm ? 0 : 1;
  S.view = S.over ?? (far ? 0 : (S.views[S.mode] ?? own));
  $('v-map').setAttribute('aria-pressed', !S.view);
  $('v-globe').setAttribute('aria-pressed', !!S.view);
  return far;
}
export const setN = (k, id) => {
  $(k).querySelector('.n').textContent = city[id].n;
  $('ask').classList.toggle('long', $('from').textContent.length + $('to').textContent.length > 26);
};
export function update(move = true) {
  if (S.pick) {
    S.pick = null;
    hint();
  }
  autoView();
  solve();
  hint();
  setN('from', S.a);
  setN('to', S.b);
  document.body.dataset.mode = S.mode;
  $('m-trade').setAttribute('aria-pressed', S.mode === 'trade');
  $('m-shock').setAttribute('aria-pressed', S.mode === 'shock');
  $('m-radio').setAttribute('aria-pressed', S.mode === 'radio');
  $('sats').setAttribute('aria-pressed', S.sats);
  $('rad').setAttribute('aria-pressed', S.air);
  const near1 = S.mode === 'trade' && !satStats(S.a, S.b);
  $('sats').classList.toggle('dim', near1);
  $('sats').title = near1
    ? 'We compare satellites only on routes over 1,000 km'
    : 'Simulated, so they never count as the fastest route.';
  card();
  status();
  slowSay();
  drawJourney();
  measureUI();
  if (move) {
    tip(null);
    $('card').scrollTop = 0;
    S.t = calm ? 1e9 : 0;
    live.hold = 0;
    S.own = S.far = false;
    frame();
  }
  live.dirty = true;
  const h = S.mode === 'trade' ? `#${S.a}-${S.b}` : S.mode === 'radio' ? '#radio' : `#shock-${S.a}`;
  const user = live.booted && move;
  try {
    if (location.hash !== h && (user || !document.getElementById(location.hash.slice(1))))
      history[user ? 'pushState' : 'replaceState'](null, '', h);
  } catch {} // an address that names a section stays until the reader picks other cities
  $('sum').textContent =
    S.mode === 'trade'
      ? `${city[S.a].n} to ${city[S.b].n}: light limit ${fmt(live.R.light.ms)}, fastest working route ${tm(live.R.best)}, best cable ${tm(live.R.glass)}, one way.`
      : S.mode === 'radio'
        ? 'Map of radio links between cities. The list below the map has all the links we found.'
        : `News from ${city[S.a].n} reaches ${city[live.R.hits[0].id].n} first, in ${tm(live.R.hits[0].r)}.`;
}
export function setPair(a, b) {
  if (a === b) return;
  S.a = a;
  S.b = b;
  S.pick = null;
  S.over = null;
  S.mode = 'trade';
  hint();
  update();
}
export function readHash() {
  const h = location.hash.slice(1),
    p = h.split('-');
  if (h === 'radio') {
    S.mode = 'radio';
    return true;
  }
  if (p[0] === 'shock' && city[p[1]]) {
    S.mode = 'shock';
    S.a = p[1];
    if (S.b === S.a) S.b = S.a === 'nyc' ? 'lon' : 'nyc';
    return true;
  }
  if (city[p[0]] && city[p[1]] && p[0] !== p[1]) {
    S.a = p[0];
    S.b = p[1];
    S.mode = 'trade';
    return true;
  }
  return false;
}
export function setView(m) {
  if (autoView()) S.over = m;
  else {
    S.views[S.mode] = m;
    S.over = null;
    save(`view-${S.mode}`, m);
  }
  autoView();
  frame(1700);
}
export function setMode(m) {
  if (m === S.mode) return;
  S.mode = m;
  S.region = 'world';
  S.pick = null;
  S.over = null;
  hint();
  update();
}
