import { DATA } from '../data/index.ts';
import { frame } from '../map/camera.ts';
import { measureUI } from '../map/network.ts';
import { ang, dense } from '../model/geometry.ts';
import { at, city, EDGES, route, SCEN, shape, straight, works } from '../model/routes.ts';
import { satPath, satStats } from '../model/satellites.ts';
import { fmt, tm } from '../text/format.ts';
import { lead, path } from '../text/links.ts';
import { card, ideal, why } from './card.ts';
import { $, calm, keep, wide } from './dom.ts';
import { hint, slowSay, tip } from './input.ts';
import { drawJourney } from './race.ts';
import { live, S } from './state.ts';

// ---------- state changes
export const wx = () => (S.air ? S.sc : 'both'); // with the radio layer off, only cables are left, whatever the weather
function wish(a, b) {
  // the direct radio link that physics would allow where none is known, as a drawable route
  const d = ideal(a, b);
  if (!d) return null;
  const g = dense([at(a), at(b)]);
  return shape({
    ms: d.ms,
    len: g.km,
    wish: true,
    legs: [
      {
        from: a,
        to: b,
        m: d.k,
        ms: d.ms,
        len: g.km,
        rev: false,
        E: { a, b, m: d.k, pts: g.pts, cum: g.cum, geo: g.km },
      },
    ],
  });
}
export const wishDead = () => live.R.wish && !SCEN[S.sc][live.R.wish.legs[0].m];
export function solve() {
  live.R = {};
  S.arr = S.freeze = 0;
  const sc = wx();
  if (S.mode === 'radio') {
    live.R.T = 60;
    live.R.air = EDGES.filter((E) => E.m !== 'fib' || E.hy).map((E, i) =>
      Object.assign(
        shape({ ms: E.ms, len: E.len, legs: [{ from: E.a, to: E.b, E, m: E.m, ms: E.ms, len: E.len, rev: false }] }),
        { o: i * 7.3 },
      ),
    );
  } else if (S.mode === 'trade') {
    live.R.light = straight(S.a, S.b);
    live.R.best = route(S.a, S.b, sc);
    live.R.clear = route(S.a, S.b, S.air ? 'clear' : 'both');
    live.R.glass = route(S.a, S.b, 'both');
    if (!live.R.best.air || Math.abs(live.R.best.ms - live.R.glass.ms) < 1e-9) live.R.best = live.R.glass;
    live.R.sat = S.sats ? satStats(S.a, S.b) : null;
    live.R.live = live.R.sat ? satPath(S.a, S.b) : null;
    live.R.wish = S.air ? wish(S.a, S.b) : null;
    const cut = S.air && live.R.clear.legs.some((l) => !works(l.E, SCEN[sc]));
    if (cut) {
      live.R.dead = live.R.clear;
      live.R.why = SCEN[S.sc].n.toLowerCase();
    }
    live.R.T = Math.max(
      live.R.glass.ms,
      live.R.sat ? live.R.sat.ms : 0,
      live.R.best.ms,
      live.R.wish ? live.R.wish.ms : 0,
    );
  } else {
    live.R.hits = DATA.cities
      .filter((c) => c.id !== S.a)
      .map((c) => {
        const r = route(S.a, c.id, sc),
          k = {};
        r.legs.forEach((l) => (k[l.m] = (k[l.m] || 0) + l.ms));
        return { id: c.id, r, kind: Object.entries(k).sort((p, q) => q[1] - p[1])[0][0] };
      })
      .sort((p, q) => p.r.ms - q.r.ms);
    live.R.T = live.R.hits[live.R.hits.length - 1].r.ms;
  }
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
    S.pick = false;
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
  S.pick = false;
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
    keep('view-' + S.mode, m);
  }
  autoView();
  frame(1700);
}
export function setMode(m) {
  if (m === S.mode) return;
  S.mode = m;
  S.region = 'world';
  S.pick = false;
  S.over = null;
  hint();
  update();
}
