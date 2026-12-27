import { C, RAD, RE } from '../model/geometry.ts';
import { at, city, MED, SCEN, where, works } from '../model/routes.ts';
import { moveSats, nextChain, SAT, satPath } from '../model/satellites.ts';
import { kmf, tm } from '../text/format.ts';
import { fx, glow, o1 } from '../ui/canvas.ts';
import { calm, FONT } from '../ui/dom.ts';
import { live, S } from '../ui/state.ts';
import { wishDead } from '../ui/update.ts';
import { sat } from './icons.ts';
import { hit, hits, LAB, split, trace, UI } from './network.ts';
import { cam, project } from './projection.ts';

// ---------- moving map layer
function packet(c, r, t, col, lift, z = 1) {
  // a head with a fading tail that follows the path; z makes it smaller on short links
  const T = Math.min(t, r.ms),
    span = Math.max(r.ms * 0.16, 0.02),
    n = 26;
  let px = null;
  for (let i = 0; i <= n; i++) {
    const s = T - span * (1 - i / n);
    if (s < 0) continue;
    const p = where(r, s);
    project(p.lon, p.lat, p.alt * lift, o1);
    if (!o1.v) {
      px = null;
      continue;
    }
    if (px && !split(px[2])) {
      c.globalAlpha = (i / n) ** 2;
      c.strokeStyle = col;
      c.lineWidth = (1 + (4.5 * i) / n) * Math.max(0.5, z);
      c.beginPath();
      c.moveTo(px[0], px[1]);
      c.lineTo(o1.x, o1.y);
      c.stroke();
    }
    px = [o1.x, o1.y, o1.d];
  }
  c.globalAlpha = 1;
  if (px) {
    glow(c, px[0], px[1], 20 * z, col);
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(px[0], px[1], Math.max(1.6, 4.2 * z), 0, 7);
    c.fill();
  }
}
let SATB = null; // the places that the arrival time and the satellite label take, so that nothing else is written there
export function result(l, X, Y) {
  // six places for the arrival time: beyond the name, on its other side, under, above, right and left of the dot
  fx.font = `600 15px ${FONT}`;
  const s = tm(live.R.best),
    w = fx.measureText(s).width,
    mid = l.x + (l.b[2] - 8 - w) / 2,
    d = l.y < Y - 6 ? -19 : 19,
    box = ([x, y]) => [x - 4, y - 14, w + 8, 18],
    bad = [
      ...UI,
      ...LAB.filter((q) => q !== l).map((q) => q.b),
      [l.b[0], l.b[1] + 4, l.b[2], l.b[3] - 8],
      [X - 11, Y - 11, 22, 22],
    ];
  const at = [
      [mid, l.y + d],
      [mid, l.y - d],
      [X - w / 2, Y + 33],
      [X - w / 2, Y - 21],
      [X + 18, Y + 5],
      [X - 18 - w, Y + 5],
    ].map(([x, y]) => [Math.max(8, Math.min(cam.w - w - 8, x)), y]),
    p = at.find((q) => q[1] > 16 && q[1] < cam.h - 6 && !bad.some((z) => hit(box(q), z))) || at[0];
  return { s, x: p[0], y: p[1], b: box(p) };
}
function pill(c, text, x, y, col) {
  // a small label next to a moving thing, tied to it with a short line
  c.font = `500 13px ${FONT}`;
  c.textAlign = 'left';
  const w = c.measureText(text).width + 20,
    at = [
      [0, -34],
      [0, 34],
      [w / 2 + 30, 0],
      [-w / 2 - 30, 0],
      [0, -70],
      [0, 70],
      [-w / 3, 34],
      [w / 3, 34],
      [-w / 3, -34],
      [w / 3, -34],
    ].map(([dx, dy]) => [
      Math.max(8, Math.min(cam.w - w - 8, x + dx - w / 2)),
      Math.min(cam.h - 18, Math.max(18, y + dy)),
    ]),
    spot = at.find(
      ([a, b]) => ![...LAB.map((l) => l.b), ...UI, ...(SATB ? [SATB] : [])].some((q) => hit([a, b - 13, w, 26], q)),
    );
  if (!spot) return;
  const [X, Y] = spot;
  c.strokeStyle = col;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(Math.max(X + 8, Math.min(X + w - 8, x)), Y > y ? Y - 13 : Y < y ? Y + 13 : Y);
  c.stroke();
  c.fillStyle = 'rgba(5,22,41,.88)';
  c.beginPath();
  c.roundRect(X, Y - 13, w, 26, 8);
  c.fill();
  c.stroke();
  c.fillStyle = '#fff';
  c.fillText(text, X + 10, Y + 4.5);
}
function rainOn(c, r, now) {
  if (!r) return;
  c.strokeStyle = 'rgba(190,225,255,.75)';
  c.lineWidth = 1.1;
  r.legs.forEach((l, i) => {
    if (l.m !== 'mw' && !l.E.hy) return;
    const n = Math.min(70, Math.max(10, (l.E.geo * cam.k) / RE / 7));
    c.beginPath();
    for (let j = 0; j < n; j++) {
      const p = where(r, l.t0 + l.ms * ((j * 0.618) % 1));
      project(p.lon, p.lat, 0, o1);
      if (!o1.v) continue;
      const f = (now / 620 + j * 0.37) % 1,
        x = o1.x + ((j * 37) % 26) - 13,
        y = o1.y - 34 + f * 40;
      c.moveTo(x, y);
      c.lineTo(x - 2.5, y + 8);
    }
    c.stroke();
  });
}
// A message crosses in tens of milliseconds, while a satellite moves 7.6 km a second: a few hundred metres per message.
// So the sky stands still while the message flies. Between two messages it runs ahead to the moment another chain is the shortest.
export const HAND = 5000;
const MOVE = 0.42;
const DRAW = 0.36; // shares of the pause: satellites fly on, then the new chain is drawn next to the old one
export function sky() {
  if (!S.sats || calm || S.mode !== 'trade' || !live.R.sat || S.t < live.R.T * 1.1 || !live.R.live) return;
  const h = (live.R.hand ??= { t0: SAT.t, ids: live.R.live.ids, s: nextChain(S.a, S.b, SAT.t, live.R.live.ids) }),
    p = Math.min(1, live.hold / HAND),
    u = Math.min(1, p / MOVE),
    e = u * u * (3 - 2 * u);
  h.sec = Math.round(h.s * e);
  if (u < 1) {
    moveSats((SAT.t = h.t0 + h.s * e));
    live.R.live = satPath(S.a, S.b, SAT.xyz, h.ids);
  } else {
    if (!h.done) {
      h.done = true;
      moveSats((SAT.t = h.t0 + h.s));
      h.old = satPath(S.a, S.b, SAT.xyz, h.ids);
      live.R.live = satPath(S.a, S.b) || live.R.live;
    }
    h.grow = Math.min(1, (p - MOVE) / DRAW);
    h.fade = Math.max(0, Math.min(1, (p - MOVE - DRAW) / 0.16));
  }
}
function chain(c, L, a, upto = 1, old = false) {
  // laser path, its shadow on the ground, and a stem from each satellite down to it
  const n = L.N.length - 1,
    k = Math.ceil(upto * (L.P.length - 1)),
    P = L.P.slice(0, k + 1),
    N = L.N.slice(1, -1).filter((_, i) => (i + 1) / n <= upto + 1e-6);
  c.strokeStyle = MED.sat.c;
  if (!old) {
    c.globalAlpha = 0.3 * a;
    c.lineWidth = 1;
    for (const q of N) {
      project(q[0], q[1], 0, o1);
      if (!o1.v) continue;
      const { x, y } = o1;
      project(q[0], q[1], q[2], o1);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(o1.x, o1.y);
      c.stroke();
      c.fillStyle = MED.sat.c;
      c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
    }
    c.globalAlpha = 0.18 * a;
    c.lineWidth = 6;
    trace(c, P, 1);
    c.stroke();
  }
  c.globalAlpha = (old ? 0.55 : 0.9) * a;
  c.lineWidth = 1.4;
  if (old) c.setLineDash([4, 6]);
  trace(c, P, 1);
  c.stroke();
  c.setLineDash([]);
  for (const q of N) {
    project(q[0], q[1], q[2], o1);
    if (o1.v) sat(c, o1.x, o1.y, Math.max(9, Math.min(17, cam.k / 50)));
  }
  c.globalAlpha = 1;
}
function constellation(c, now) {
  SATB = null;
  const X = SAT.xyz,
    b = SAT.up;
  c.fillStyle = MED.sat.c;
  const q = Math.max(1.2, Math.min(2.2, cam.k / 300)),
    X0 = cam.cx - cam.k * cam.ox * cam.m,
    Y0 = cam.cy + cam.k * cam.oy * cam.m; // bright around the edge of the Earth, faint over it
  for (let i = 0; i < SAT.n; i++) {
    project(Math.atan2(X[i * 3 + 1], X[i * 3]) / RAD, Math.asin(X[i * 3 + 2] / SAT.r) / RAD, b, o1);
    c.globalAlpha = (S.pick ? 0.4 : 1) * (cam.m > 0.5 && Math.hypot(o1.x - X0, o1.y - Y0) > cam.k ? 0.75 : 0.13);
    if (o1.v && o1.x > 0 && o1.x < cam.w && o1.y > 0 && o1.y < cam.h) c.fillRect(o1.x - q / 2, o1.y - q / 2, q, q);
  }
  c.globalAlpha = 1;
  const L = live.R.live,
    h = live.R.hand,
    a = S.look && S.look !== 'sat' ? 0.18 : 1;
  if (!L || S.pick) return;
  if (h?.old) {
    chain(c, h.old, a * (1 - (h.fade || 0)), 1, true);
    chain(c, L, a, h.grow);
  } else chain(c, L, a);
  if (!h) {
    packet(c, L, (S.t * L.ms) / live.R.sat.ms, MED.sat.c, 1);
    c.font = `450 12.5px ${FONT}`;
    const s = 'simulated satellites, 550 km up',
      w = c.measureText(s).width,
      B = [
        ...LAB.map((l) => l.b),
        ...UI,
        ...hits.filter((q) => q[0] === S.a || q[0] === S.b).map((q) => [q[1] - 14, q[2] - 30, 28, 44]),
      ];
    for (const [P, k] of [
      [L.P, 1],
      [live.R.light.P, 0],
      [live.R.best.P, 1],
      [live.R.glass.P, 0],
    ]) {
      let u = null;
      for (const p of P) {
        project(p.lon, p.lat, p.alt * k, o1);
        if (!o1.v) {
          u = null;
          continue;
        }
        const m = Math.min(60, Math.ceil(u ? Math.hypot(o1.x - u[0], o1.y - u[1]) / 5 : 1) || 1);
        for (let j = 1; j <= m; j++)
          B.push([
            (u ? u[0] + ((o1.x - u[0]) * j) / m : o1.x) - 1,
            (u ? u[1] + ((o1.y - u[1]) * j) / m : o1.y) - 1,
            2,
            2,
          ]);
        u = [o1.x, o1.y];
      }
    }
    for (const n of L.N.slice(1, -1)) {
      project(n[0], n[1], n[2], o1);
      if (!o1.v) continue;
      const X = o1.x,
        Y = o1.y,
        q = [
          [X - w / 2, Y - 15],
          [X + 18, Y + 4],
          [X - w - 18, Y + 4],
          [X - w / 2, Y + 24],
          [X - w - 14, Y - 9],
          [X + 14, Y + 17],
          [X + 14, Y - 9],
          [X - w - 14, Y + 17],
        ].find(
          ([x, y]) =>
            x > 6 && x + w < cam.w - 6 && y > 14 && y < cam.h - 8 && !B.some((z) => hit([x - 2, y - 11, w + 4, 15], z)),
        );
      if (!q) continue;
      SATB = [q[0] - 4, q[1] - 14, w + 8, 20];
      c.textAlign = 'left';
      c.lineWidth = 3.5;
      c.strokeStyle = 'rgba(5,22,40,.8)';
      c.strokeText(s, ...q);
      c.fillStyle = '#ddd3ff';
      c.fillText(s, ...q);
      break;
    }
  }
}
function ring(c, lon, lat, w, pts) {
  // a circle at angular distance w; on the flat map it stops where the drawn Earth ends
  const la = lat * RAD,
    lo = lon * RAD;
  let pen = 0,
    ld = 0;
  c.beginPath();
  for (let i = 0; i <= 160; i++) {
    const b = (i / 160) * 2 * Math.PI,
      y = Math.asin(Math.sin(la) * Math.cos(w) + Math.cos(la) * Math.sin(w) * Math.cos(b)),
      x = lo + Math.atan2(Math.sin(b) * Math.sin(w) * Math.cos(la), Math.cos(w) - Math.sin(la) * Math.sin(y));
    project(x / RAD, y / RAD, 0, o1);
    if (!o1.v || (cam.m < 0.5 && (y < -1.1 || y > 1.46)) || (pen && split(ld))) {
      pen = 0;
      if (!o1.v || (cam.m < 0.5 && (y < -1.1 || y > 1.46))) continue;
    }
    pen++ ? c.lineTo(o1.x, o1.y) : c.moveTo(o1.x, o1.y);
    ld = o1.d;
    if (pts) pts.push([o1.x, o1.y]);
  }
}
export function drawFx(now) {
  const c = fx;
  c.setTransform(live.dpr, 0, 0, live.dpr, 0, 0);
  c.clearRect(0, 0, cam.w, cam.h);
  c.lineCap = c.lineJoin = 'round';
  if (S.sats && S.mode === 'trade') constellation(c, now);
  const wet = !SCEN[S.sc].mw;
  if (S.mode === 'trade') {
    if (!S.pick) {
      const w = live.R.dead || live.R.clear;
      if (wet) rainOn(c, w, now);
      if (live.R.wish && !wishDead(live.R.wish)) packet(c, live.R.wish, S.t, MED[live.R.wish.legs[0].m].c, 1, 0.6);
      packet(c, live.R.light, S.t, '#ffffff', 0);
      packet(c, live.R.glass, S.t, MED.fib.c, 0);
      if (live.R.best !== live.R.glass) {
        const l = live.R.best.legs[where(live.R.best, S.t).li];
        packet(c, live.R.best, S.t, MED[l.E.hy ? 'mw' : l.m].c, 1);
      }
      if (S.t >= live.R.best.ms && S.arr) {
        const age = (now - S.arr) / 1000;
        project(...at(S.b), 0, o1);
        if (o1.v && age < 1.6) {
          const X = o1.x,
            Y = o1.y;
          c.globalAlpha = Math.max(0, 1 - age / 0.5);
          glow(c, X, Y, 72, '#ffffff');
          for (let q = 0; q < 3; q++) {
            const u = Math.max(0, Math.min(1, (age - q * 0.16) / 1.1));
            if (!u || u === 1) continue;
            c.globalAlpha = (1 - u) * 0.9;
            c.strokeStyle = '#fff';
            c.lineWidth = 2.5;
            c.beginPath();
            c.arc(X, Y, 12 + 74 * u, 0, 7);
            c.stroke();
          }
          c.globalAlpha = 1;
        }
      }
      if (live.R.best !== live.R.glass && S.t >= live.R.best.ms && S.t < live.R.glass.ms) {
        const p = where(live.R.glass, S.t);
        project(p.lon, p.lat, 0, o1);
        const left = live.R.glass.len * (1 - S.t / live.R.glass.ms);
        if (o1.v && left > 1 && o1.x > 0 && o1.x < cam.w && o1.y > 0 && o1.y < cam.h)
          pill(c, `Cable: ${kmf(left)} km to go`, o1.x, o1.y, MED.fib.c);
      }
      if (live.R.live && live.R.sat.ms < live.R.best.ms && S.t >= live.R.sat.ms) {
        const u = (S.t - live.R.sat.ms) / (live.R.T * 0.12);
        project(...at(S.b), 0, o1);
        if (o1.v && u < 1) {
          c.strokeStyle = MED.sat.c;
          c.lineWidth = 2;
          for (const q of [0, 0.3])
            if (u > q) {
              c.globalAlpha = 1 - u;
              c.beginPath();
              c.arc(o1.x, o1.y, 12 + 34 * (u - q), 0, 7);
              c.stroke();
            }
          c.globalAlpha = 1;
        }
      }
    }
  } else if (S.mode === 'radio') {
    // all links at once, each looping at the same true relative speed: one millisecond takes a ninth of a second
    if (!calm)
      for (const r of live.R.air) {
        const E = r.legs[0].E;
        const L = (E.geo * cam.k) / RE;
        if (L > 35 && works(E, SCEN[S.sc]))
          packet(c, r, (S.rt / 110 + r.o) % (r.ms + 5), MED[E.hy ? 'fib' : E.m].c, 1, Math.min(1, L / 135));
      }
  } else {
    const a = city[S.a],
      w = (S.t * C) / RE;
    for (const v of [w]) {
      if (v <= 0 || v >= Math.PI) continue;
      const pts = [];
      ring(c, a.lon, a.lat, v, pts);
      c.strokeStyle = '#fff';
      c.globalAlpha = 0.95;
      c.lineWidth = 1.6;
      c.stroke();
      if (v > 0.06 && v < 2.8) {
        const s = 'light',
          B = [...LAB.map((l) => l.b), ...UI],
          m = pts.length,
          p = [0.2, 0.28, 0.12, 0.7, 0.8, 0.5, 0.05, 0.4, 0.6, 0.9]
            .map((f) => pts[Math.floor(f * m)])
            .find(
              (p) =>
                p &&
                p[0] > 20 &&
                p[0] < cam.w - 60 &&
                p[1] > 20 &&
                p[1] < cam.h - 20 &&
                !B.some((b) => hit([p[0] + 6, p[1] - 14, 36, 18], b)),
            );
        if (p) {
          c.globalAlpha = 1;
          c.font = `italic 500 14px ${FONT}`;
          c.textAlign = 'left';
          c.lineWidth = 4;
          c.strokeStyle = 'rgba(5,22,40,.82)';
          c.strokeText(s, p[0] + 8, p[1]);
          c.fillStyle = '#fff';
          c.fillText(s, p[0] + 8, p[1]);
        }
      }
    }
    c.globalAlpha = 1;
    for (const h of live.R.hits) {
      if (h.r.ms > S.t) continue;
      project(...at(h.id), 0, o1);
      if (!o1.v) continue;
      const age = S.t - h.r.ms,
        u = Math.min(1, age / (live.R.T * 0.1)),
        col = MED[h.kind].c;
      c.globalAlpha = 0.9;
      c.fillStyle = col;
      c.beginPath();
      c.arc(o1.x, o1.y, 5, 0, 7);
      c.fill();
      c.globalAlpha = 1 - u;
      c.strokeStyle = col;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(o1.x, o1.y, 5 + 26 * u, 0, 7);
      c.stroke();
      c.globalAlpha = 1;
    }
  }
  if (S.pick) {
    project(...at(S.pick), 0, o1);
    if (o1.v) {
      c.strokeStyle = '#fff';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(o1.x, o1.y, 15 + 3 * Math.sin(now / 260), 0, 7);
      c.stroke();
    }
  }
  if (S.pick && S.ptr) {
    c.strokeStyle = '#fff';
    c.setLineDash([3, 6]);
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(o1.x, o1.y);
    c.lineTo(...S.ptr);
    c.stroke();
    c.setLineDash([]);
  }
  for (const l of LAB) {
    c.font = l.font;
    c.textAlign = 'left';
    c.lineJoin = 'round';
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(5,22,40,.82)';
    c.strokeText(l.n, l.x, l.y);
    c.fillStyle = l.col;
    c.fillText(l.n, l.x, l.y);
  }
  if (S.mode === 'trade' && !S.pick && S.t >= live.R.best.ms) {
    // the result, written at the city where the message has just arrived
    const l = LAB.find((q) => q.end && q.id === S.b),
      h = hits.find((q) => q[0] === S.b);
    if (!l || !h || !live.RES) return;
    const m = live.R.best.legs[live.R.best.legs.length - 1].m,
      { s, x, y } = live.RES;
    c.font = `600 15px ${FONT}`;
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(5,22,40,.82)';
    c.strokeText(s, x, y);
    c.fillStyle = { mw: '#ff9db8', hf: '#ffc997', fib: '#a9ddff' }[m];
    c.fillText(s, x, y);
  }
}
