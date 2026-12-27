import { go, home, stepFly, target } from '../map/camera.ts';
import { earth, LIT } from '../map/earth.ts';
import { drawFx, HAND, sky } from '../map/effects.ts';
import { drawNet, measureUI } from '../map/network.ts';
import { cam } from '../map/projection.ts';
import { C, RE, wrap } from '../model/geometry.ts';
import { at, city, SCEN } from '../model/routes.ts';
import { fcv, gcv, ncv } from './canvas.ts';
import { $, calm, wide } from './dom.ts';
import { slowSay } from './input.ts';
import { drawJfx, drawJourney, J } from './race.ts';
import { live, S } from './state.ts';
import { status } from './update.ts';

// ---------- light on the ground
function light(now, dt) {
  // sets LIT for this frame; true while the Earth has to be drawn again
  const L = LIT,
    was = [L.a, L.st, L.ti, L.rn].join(),
    air = S.mode === 'trade' && !S.pick;
  L.a = 0;
  if (!calm && S.mode === 'shock') {
    const w = (S.t * C) / RE;
    if (w > 0 && w < 3) Object.assign(L, { lon: city[S.a].lon, lat: city[S.a].lat, w, a: 0.8, g: 2 });
  }
  if (!calm && air && S.arr) {
    const u = (now - S.arr) / 1400;
    if (u < 1)
      Object.assign(L, {
        lon: city[S.b].lon,
        lat: city[S.b].lat,
        w: 0.16 * (1 - (1 - u) ** 3),
        a: 0.7 * (1 - u),
        g: 0.8,
      });
  }
  const step = (v, to) => (calm ? to : v + Math.sign(to - v) * Math.min(Math.abs(to - v), dt / 600)),
    age = (now - (S.wxT || -1e9)) / 4000;
  L.st = step(L.st, SCEN[S.sc].hf ? 0 : 1);
  if (L.st && !calm && age < 1) L.ti = 3 * (1 - (1 - age) ** 2);
  const wet =
    air && live.R.dead && !SCEN[S.sc].mw
      ? live.R.dead.legs.filter((l) => l.m === 'mw' || l.E.hy).sort((p, q) => q.len - p.len)[0]
      : null;
  if (wet) {
    L.p = at(wet.from);
    L.q = at(wet.to);
  }
  L.rn = step(L.rn, wet ? 1 : 0);
  if (!L.p) L.rn = 0;
  return L.a > 0 || [L.a, L.st, L.ti, L.rn].join() !== was;
}
// ---------- loop
let last = 0;
let slow = 16;
let frames = 0;
let maxRes = 2;
function pace(raw) {
  // lower the resolution when a device cannot keep up
  if (raw > 90) return;
  slow += (raw - slow) * 0.04;
  if (++frames > 90 && slow > 27 && maxRes > 1 && devicePixelRatio > 1) {
    maxRes -= 0.5;
    frames = 0;
    slow = 16;
    size(true);
  }
}
let said = '';
export let between = false;
function later(h) {
  // words for the change of satellites between two messages
  const s =
    !h || S.pick
      ? ''
      : !h.done
        ? `The satellites keep moving: ${h.sec} s later`
        : h.old.ids.join() === live.R.live.ids.join()
          ? `${h.s} s later the path still uses the same satellites`
          : `${h.s} s later other satellites give a shorter path`;
  if (s === said) return;
  said = s;
  if (!wide.matches) {
    $('later').hidden = true;
    if (s) $('why').textContent = s;
    else status();
    return;
  }
  $('later').textContent = s;
  $('later').hidden = !s;
}
export function tick(now) {
  requestAnimationFrame(tick);
  const raw = now - last || 16,
    dt = Math.min(60, raw);
  last = now;
  if (!live.seen) return;
  pace(raw);
  if (live.fly) stepFly(dt);
  if (light(now, dt) || live.dirty) earth.draw(S.sun);
  if (live.dirty) {
    drawNet();
    live.dirty = false;
  }
  if (S.play && !S.pick && !(live.fly && live.fly.t < 0.55 && S.t === 0)) {
    const D = (S.mode === 'trade' ? 6200 : 9500) / S.pace;
    if (S.t < live.R.T * 1.1) {
      let step = (dt / D) * live.R.T;
      if (S.mode === 'trade' && S.t < live.R.best.ms && S.t + step >= live.R.best.ms) {
        S.arr = now;
        if (live.R.best !== live.R.glass) S.freeze = 1500;
      }
      if (S.freeze > 0) {
        S.freeze -= dt;
        step *= 0.05;
      }
      S.t += step;
    } else if ((live.hold += dt) > (S.sats && live.R.live && !calm ? HAND : 700)) {
      S.t = 0;
      live.hold = S.arr = 0;
      live.R.hand = null;
    }
    sky();
  }
  if (S.mode === 'shock' && S.view && !calm && !S.own) {
    const far = S.t > 33 && S.t < live.R.T * 1.1;
    if (far !== !!S.far) {
      S.far = far;
      go(far ? { ...home(), lon: wrap(city[S.a].lon + 165), lat: -city[S.a].lat * 0.2 } : target(), 2200);
      live.fly.dip = 0.06;
    }
  } // the globe turns once with the light, never against the hand of the reader
  if (S.play) S.rt = (S.rt || 0) + dt;
  drawFx(now);
  if (J) drawJfx();
  const shown = Math.min(S.t, live.R.T),
    h = S.sats && S.mode === 'trade' && live.R.hand;
  later(h);
  if (!!h !== between) {
    between = !!h;
    slowSay();
  }
  $('clock').textContent = h
    ? `+${h.sec} s`
    : live.R.T < 1
      ? Math.round(shown * 1000) + ' µs'
      : (shown + 1e-7).toFixed(live.R.T < 9.995 ? 2 : 1) + ' ms';
}
export function size(force) {
  const b = $('stage').getBoundingClientRect(),
    same = b.width === cam.w && b.height === cam.h,
    q = Math.min(maxRes, devicePixelRatio || 1);
  if (same && q === live.dpr && !force) return;
  live.dpr = q;
  cam.w = b.width;
  cam.h = b.height;
  for (const c of [gcv, ncv, fcv]) {
    c.width = Math.round(b.width * live.dpr);
    c.height = Math.round(b.height * live.dpr);
  }
  if (live.R.T) {
    drawJourney();
    measureUI();
    if (!same) {
      const to = target();
      if (live.fly) Object.assign(live.fly.to, to);
      else Object.assign(cam, { m: S.view, r: 0 }, to);
    }
  }
  live.dirty = true;
}
