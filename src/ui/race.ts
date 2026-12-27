import { relief } from '../map/earth.ts';
import { mast, rack, sat, tower } from '../map/icons.ts';
import { city, MED, SCEN, where } from '../model/routes.ts';
import { fmt, num, pre, rough, up } from '../text/format.ts';
import { mixed } from '../text/links.ts';
import { glow, jcv, jx, kcv, kx } from './canvas.ts';
import { $, calm, FONT } from './dom.ts';
import { live, S } from './state.ts';
import { wishDead } from './update.ts';

// ---------- journey cross-sections, all on one time axis
export let J = null;
const nice = (T) => [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => T / s <= 7.5) || 50;
const SLIM = 23;
function plan() {
  // lane positions: slim lines by default, the full cross-section on request
  const w = $('jbox').clientWidth,
    deep = S.deep,
    small = w < 560,
    stack = !deep && S.mode === 'trade' && w < 262,
    L = deep ? 10 : stack ? 4 : small ? 94 : 142,
    end =
      S.mode === 'shock' && !deep
        ? 100
        : deep
          ? small
            ? 88
            : 116
          : stack
            ? 6
            : small
              ? 122 + (live.R.T >= 99.9 ? 6 : 0)
              : 170,
    lanes = [];
  let y = deep ? 24 : 0;
  $('more').textContent =
    S.mode === 'shock' ? (deep ? 'Fewer names' : 'More names') : deep ? 'Simple view' : 'Side view';
  $('more').setAttribute('aria-expanded', deep);
  $('journey').classList.toggle('deep', deep);
  const add = (k, r, h) => {
    lanes.push({ k, r, y, h: deep || k === 'hits' ? h : stack ? 33 : SLIM });
    y += lanes[lanes.length - 1].h;
  };
  if (S.mode === 'trade') {
    add('light', live.R.light, 27);
    if (live.R.sat) add('sat', live.R.sat, 41);
    if (live.R.wish) add('wish', live.R.wish, 88);
    for (const air of [live.R.dead, live.R.best !== live.R.glass && live.R.best])
      if (air) add('air', air, air.legs.some((q) => q.m !== 'fib') ? 88 : 66);
    add('glass', live.R.glass, small ? 84 : 72);
  } else add('hits', null, deep ? (small ? 150 : 168) : 72);
  const T = live.R.T;
  J = { w, h: y + (deep ? 8 : 0), L: S.mode === 'shock' ? 10 : L, lanes, T, small, deep, stack, even: !calm };
  J.end = w - end;
  J.at = (r, t) => (J.deep || !J.even ? J.x(t) : J.L + Math.min(1, t / r.ms) * (J.end - J.L));
  J.x = (ms) => J.L + (ms / T) * (w - J.L - end);
  const hh = J.h;
  for (const v of [jcv, kcv]) {
    v.width = w * live.dpr;
    v.height = hh * live.dpr;
    v.style.width = w + 'px';
    v.style.height = hh + 'px';
  }
  $('jbox').style.height = hh + 'px';
  $('hero').style.setProperty('--fh', $('foot').offsetHeight + 'px');
  $('hero').style.setProperty('--sh', $('stage').offsetHeight + 'px');
}
const seaX = (r, a, b, f) => {
  for (let x = a; x <= b; x += 1.5) f(x, where(r, ((x - J.L) / (J.x(r.ms) - J.L)) * r.ms));
};
export function drawJourney() {
  if (S.mode === 'radio') {
    J = null;
    $('hero').style.setProperty('--fh', $('foot').offsetHeight + 'px');
    return;
  }
  plan();
  const c = jx,
    { w, h, x } = J;
  c.setTransform(live.dpr, 0, 0, live.dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  c.lineJoin = c.lineCap = 'round';
  c.textBaseline = 'alphabetic';
  if (!J.deep && S.mode === 'trade') {
    for (const l of J.lanes) laneSlim(c, l);
    return;
  }
  const st = nice(J.T);
  if (J.deep) {
    c.font = `450 13px ${FONT}`;
    c.fillStyle = '#9fc0d8';
    c.strokeStyle = 'rgba(143,211,255,.13)';
    c.lineWidth = 1;
    for (let t = 0; t <= J.T * 1.001; t += st) {
      const X = x(t),
        v = t;
      c.textAlign = t ? 'center' : 'left';
      if (!J.small || Math.round(t / st) % 2 === 0)
        c.fillText(t ? (J.T < 1 ? Math.round(v * 1000) + ' µs' : +v.toFixed(2) + ' ms') : '0', X, 15);
      c.beginPath();
      c.moveTo(X, 22);
      c.lineTo(X, h);
      c.stroke();
    }
  }
  c.textAlign = 'left';
  for (const l of J.lanes)
    ({ light: laneLine, sat: laneSat, wish: laneAir, air: laneAir, glass: laneGlass, hits: laneHits })[l.k](c, l);
}
function laneName(l) {
  if (l.k === 'wish') return l.r.legs[0].m === 'hf' ? 'Shortwave' : 'Microwave';
  if (l.k !== 'air')
    return { light: 'Light limit', sat: J.small ? 'Satellites' : 'Satellites (simulated)', glass: 'Cable' }[l.k];
  const m = new Set(l.r.legs.map((q) => q.m));
  return m.has('fib') ? 'Radio + cable' : m.size > 1 ? 'Radio' : m.has('mw') ? 'Microwave' : 'Shortwave';
}
const blocked = (r) => {
  const mw = !SCEN[S.sc].mw && r.legs.some((l) => l.m === 'mw' || l.E.hy),
    hf = !SCEN[S.sc].hf && r.legs.some((l) => l.m === 'hf');
  return mw && hf ? 'blocked' : mw ? 'rain blocks it' : 'storm blocks it';
};
function laneSlim(c, l) {
  // one thin line per medium, with the legs in their own colours; all lanes are equally long
  const r = l.r,
    y = l.y + (J.stack ? 25 : l.h / 2),
    ty = J.stack ? l.y + 13 : y + 4.5,
    dead = r === live.R.dead || (l.k === 'wish' && wishDead(l.r)),
    X1 = J.at(r, r.ms);
  c.globalAlpha = dead ? 0.45 : 1;
  c.font = `500 13px ${FONT}`;
  c.fillStyle = '#c4d9e8';
  c.fillText(laneName(l), 0, ty);
  c.lineWidth = 1.6;
  if (l.k === 'light') {
    c.strokeStyle = '#fff';
    c.setLineDash([1.5, 5]);
    c.beginPath();
    c.moveTo(J.L, y);
    c.lineTo(X1, y);
    c.stroke();
    c.setLineDash([]);
  } else if (l.k === 'sat') {
    c.strokeStyle = MED.sat.c;
    c.beginPath();
    c.moveTo(J.L, y);
    c.lineTo(X1, y);
    c.stroke();
    const n = Math.max(1, Math.min(9, live.R.live ? live.R.live.sats : 5, Math.floor((X1 - J.L) / 50)));
    for (let i = 0; i < n; i++) sat(c, J.L + ((X1 - J.L) * (i + 0.5)) / n, y, 8);
  } else
    for (const q of r.legs) {
      const a = J.at(r, q.t0),
        b = J.at(r, q.t1);
      c.strokeStyle = MED[q.m].c;
      c.lineWidth = 1.8;
      if (l.k === 'wish') {
        c.lineWidth = 1.4;
        c.setLineDash([2, 4]);
        c.beginPath();
        for (let x = a; x <= b; x += 1) {
          const Y = slimY(l, ((x - J.L) / (X1 - J.L)) * r.ms);
          x === a ? c.moveTo(x, Y) : c.lineTo(x, Y);
        }
        c.stroke();
        c.setLineDash([]);
        continue;
      }
      if (q.m === 'hf') {
        c.beginPath();
        for (let x = a; x <= b; x += 1) {
          const Y = slimY(l, ((x - J.L) / (X1 - J.L)) * r.ms);
          x === a ? c.moveTo(x, Y) : c.lineTo(x, Y);
        }
        c.stroke();
        mast(c, a + 3, y + 7, 13);
        mast(c, b - 3, y + 7, 13);
      } else if (q.m === 'mw') {
        const n = Math.max(1, Math.min(q.hops, Math.floor((b - a) / 13)));
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(a, y - 6);
        c.lineTo(b, y - 6);
        c.stroke();
        for (let j = 0; j <= n; j++) tower(c, a + ((b - a) * j) / n, y + 7, 13);
      } else {
        c.beginPath();
        c.moveTo(a, y + (l.k === 'air' ? 3 : 0));
        c.lineTo(b, y + (l.k === 'air' ? 3 : 0));
        c.stroke();
        if (q.E.hy) {
          c.strokeStyle = MED.mw.c;
          c.setLineDash([6, 9]);
          c.stroke();
          c.setLineDash([]);
        }
      }
    }
  const p = l.k === 'sat' || l.k === 'wish' ? 'in theory ' : pre(r),
    [n, u] = num(up(r)),
    d = !J.small && r === live.R.best && S.air && S.sc !== 'clear' ? r.ms - live.R.clear.ms : 0,
    dg = r.ms < 9.995 ? 2 : 1,
    soft = `450 13px ${FONT}`;
  const parts = dead
    ? [[l.k === 'wish' ? (SCEN[S.sc].hf ? 'rain blocks it' : 'storm blocks it') : blocked(r), soft, '#b7d0e2']]
    : [
        [p, soft, '#b7d0e2'],
        [n + ' ', `650 13.5px ${FONT}`, '#fff'],
        [u, soft, '#b7d0e2'],
        [
          d > 0.05
            ? '  +' +
              (d < 0.995
                ? fmt(d)
                : (live.R.clear.lim && !rough(live.R.clear) && !rough(r)
                    ? Math.floor(d * 10 ** dg + 1e-6) / 10 ** dg
                    : d
                  ).toFixed(dg))
            : '',
          `600 13px ${FONT}`,
          '#ffd08a',
        ],
      ]; // the last part is what the weather costs
  let X = X1 + 12;
  if (J.stack) {
    X = J.w;
    for (const [t, f] of parts) {
      c.font = f;
      X -= c.measureText(t).width;
    }
  }
  c.globalAlpha = dead ? 0.9 : 1;
  for (const [t, f, col] of parts) {
    c.font = f;
    c.fillStyle = col;
    c.fillText(t, X, ty);
    X += c.measureText(t).width;
  }
  c.globalAlpha = 1;
}
function slimY(l, t) {
  const y = l.y + (J.stack ? 25 : l.h / 2);
  if (l.k !== 'air' && l.k !== 'wish') return y;
  const q = where(l.r, t),
    g = l.r.legs[q.li];
  return g.m === 'mw'
    ? y - 6
    : g.m === 'fib'
      ? y + 3
      : y + 3 - 11 * Math.abs(Math.sin(Math.PI * ((q.f * g.hops) % 1))) ** 0.7;
}
function flag(c, l, y, dead, min = 0) {
  const X = Math.max(min, J.x(l.r.ms) + 10),
    [n, u] = num(up(l.r));
  c.textAlign = 'left';
  c.fillStyle = dead ? '#7f9bb1' : '#fff';
  c.font = `600 17px ${FONT}`;
  c.fillText(n, X, y);
  const q = c.measureText(n).width;
  c.font = `450 13px ${FONT}`;
  c.fillStyle = '#b7d0e2';
  c.fillText(u, X + q + 4, y);
  if (pre(l.r)) c.fillText(pre(l.r).trim(), X, y - 17);
}
function laneLine(c, l) {
  const y = l.y + 22;
  c.strokeStyle = '#fff';
  c.lineWidth = 2;
  c.globalAlpha = 0.9;
  c.beginPath();
  c.moveTo(J.L, y);
  c.lineTo(J.x(l.r.ms), y);
  c.stroke();
  c.globalAlpha = 1;
  c.font = `500 13px ${FONT}`;
  c.fillStyle = '#e6f2fb';
  c.fillText('Light limit, shortest path', J.L, y - 8);
  flag(c, l, y + 7, false, J.L + c.measureText('Light limit, shortest path').width + 12);
}
function satY(l, t) {
  const f = t / l.r.ms,
    u = Math.min(0.24, 700 / l.r.len),
    a = l.y + 27,
    b = l.y + l.h - 6;
  return f < u ? b - ((b - a) * f) / u : f > 1 - u ? b - ((b - a) * (1 - f)) / u : a;
}
function laneSat(c, l) {
  const r = l.r,
    X = J.x(r.ms),
    u = Math.min(0.24, 700 / r.len),
    a = l.y + 27,
    b = l.y + l.h - 6;
  c.font = `500 13px ${FONT}`;
  c.fillStyle = '#e6f2fb';
  c.fillText(
    J.small ? 'Laser satellites (simulated)' : 'Laser satellites (simulated), travel time only',
    J.L,
    l.y + 15,
  );
  c.strokeStyle = MED.sat.c;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(J.L, b);
  c.lineTo(J.x(r.ms * u), a);
  c.lineTo(J.x(r.ms * (1 - u)), a);
  c.lineTo(X, b);
  c.stroke();
  const n = Math.max(1, Math.round((r.len * (1 - 2 * u)) / 1900));
  for (let i = 0; i <= n; i++) sat(c, J.x(r.ms * (u + ((1 - 2 * u) * i) / n)), a, 12);
  flag(c, l, b);
}
function wash(c, x0, y0, w, h, a, b) {
  const g = c.createLinearGradient(0, y0, 0, y0 + h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.fillStyle = g;
  c.fillRect(x0, y0, w, h);
}
function tag(c, text, x, y, col) {
  const w = c.measureText(text).width;
  c.fillStyle = 'rgba(6,26,48,.72)';
  c.beginPath();
  c.roundRect(x - w / 2 - 7, y - 14, w + 14, 20, 5);
  c.fill();
  c.fillStyle = col;
  c.textAlign = 'center';
  c.fillText(text, x, y + 1);
  c.textAlign = 'left';
}
function ease(G, sea) {
  // let the land rise from the shore instead of standing as a wall
  const n = G.length,
    d = new Float32Array(n);
  let q = 99;
  for (let i = 0; i < n; i++) d[i] = q = G[i][2] ? q + 1 : 0;
  q = 99;
  for (let i = n - 1; i >= 0; i--) {
    q = G[i][2] ? q + 1 : 0;
    d[i] = Math.min(d[i], q);
  }
  const h = G.map((g, i) => (g[2] ? (sea - g[1]) * Math.min(1, Math.sqrt(d[i] / 14)) : 0));
  for (let i = 0; i < n; i++)
    if (G[i][2]) {
      let s = 0,
        k = 0;
      for (let j = -3; j <= 3; j++)
        if (h[i + j] !== undefined) {
          s += h[i + j];
          k++;
        }
      G[i][1] = sea - s / k;
    }
}
function laneAir(c, l) {
  const r = l.r,
    dead = r === live.R.dead || (l.k === 'wish' && wishDead(l.r)),
    X0 = J.L,
    X1 = J.x(r.ms),
    top = l.y + 26,
    base = l.y + l.h - 14;
  c.globalAlpha = dead ? 0.6 : 1;
  l.top = top;
  l.base = base;
  c.font = `500 13px ${FONT}`;
  c.fillStyle = '#e6f2fb';
  const used = [...new Set(r.legs.map((q) => q.m))].filter((m) => m !== 'fib').map((m) => MED[m].n.toLowerCase());
  c.fillText(
    l.k === 'wish'
      ? `${laneName(l)}, in theory${dead ? (SCEN[S.sc].hf ? ': rain blocks it' : ': storm blocks it') : ''}`
      : dead
        ? 'Radio path: ' + blocked(r)
        : used.length
          ? r.legs.reduce((q, g) => q + (g.m === 'fib' ? g.ms : 0), 0) > r.ms * 0.5
            ? J.small
              ? 'Mostly cable, with ' + used.map((t) => t.replace(/microwave | radio/g, '')).join(' and ')
              : `Mostly cable, with ${used.join(' and ')} for ${fmt(r.legs.reduce((q, g) => q + (g.m !== 'fib' ? g.ms : 0), 0))}`
            : r.legs.some((q) => q.m === 'fib')
              ? ((t) => t[0].toUpperCase() + t.slice(1))(
                  r.legs
                    .map((q) => (q.m === 'fib' ? 'cable' : MED[q.m].n.toLowerCase()))
                    .filter((v, i, z) => v !== z[i - 1])
                    .join(', then '),
                )
              : 'By ' + used.join(', then ')
          : mixed(r.legs.find((q) => q.E.hy)?.E),
    X0,
    l.y + 16,
  );
  c.save();
  c.beginPath();
  c.roundRect(X0, top, X1 - X0, l.h - 28, 4);
  c.clip();
  wash(c, X0, top, X1 - X0, l.h, '#0d2f4d', '#123e60');
  // land and sea below
  const G = (l.g = []);
  seaX(r, X0, X1, (x, p) => {
    const land = relief.land(p.lon, p.lat),
      m = land ? Math.max(0, relief.metres(p.lon, p.lat)) : 0;
    G.push([x, land ? base - 3 - Math.min(17, Math.sqrt(m) * 0.36) : base, land]);
  });
  ease(G, base);
  c.fillStyle = '#1f6d93';
  c.fillRect(X0, base, X1 - X0, 20);
  c.fillStyle = '#48697f';
  let on = false;
  c.beginPath();
  for (const [x, y, land] of G) {
    if (land && !on) {
      c.moveTo(x, base + 20);
      on = true;
    }
    if (land) c.lineTo(x, y);
    if (!land && on) {
      c.lineTo(x, base + 20);
      on = false;
    }
  }
  if (on) c.lineTo(X1, base + 20);
  c.fill();
  l.gy = (x) => G[Math.max(0, Math.min(G.length - 1, Math.round((x - X0) / 1.5)))]?.[1] ?? base;
  r.legs.forEach((q, i) => {
    const a = J.x(q.t0),
      b = J.x(q.t1);
    if (q.m === 'hf') {
      wash(c, a, top, b - a, 20, 'rgba(255,184,119,.62)', 'rgba(255,184,119,0)');
      c.strokeStyle = MED.hf.c;
      c.lineWidth = 2;
      c.beginPath();
      for (let x = a; x <= b; x += 1) {
        const y = airY(l, ((x - X0) / (X1 - X0)) * r.ms);
        x === a ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke();
      mast(c, a + 5, l.gy(a + 5), 22);
      mast(c, b - 5, l.gy(b - 5), 22);
      c.font = `450 13px ${FONT}`;
      const s = 'upper layer of the ionosphere, about 300 km up',
        w = c.measureText(s).width,
        hop = (b - a) / q.hops;
      if (hop > w + 40) tag(c, s, a + hop / 2, top + 27, '#ffe3c6');
      if (q.hops > 1 && hop > 90) {
        const p = where(r, q.t0 + q.ms / q.hops);
        c.font = `450 12px ${FONT}`;
        c.fillStyle = '#ffe3c6';
        c.textAlign = 'center';
        c.fillText(relief.land(p.lon, p.lat) ? 'bounces off the ground' : 'bounces off the sea', a + hop, base + 10);
        c.textAlign = 'left';
      }
    }
    if (q.m === 'mw') {
      const hop = (b - a) / q.hops,
        s = Math.max(1, Math.ceil(15 / hop)),
        n = Math.max(1, Math.floor(q.hops / s));
      c.strokeStyle = MED.mw.c;
      c.lineWidth = 1.6;
      c.beginPath();
      for (let j = 0; j <= n; j++) {
        const x = a + ((b - a) * j) / n;
        j ? c.lineTo(x, l.gy(x) - 23) : c.moveTo(x, l.gy(x) - 23);
      }
      c.stroke();
      for (let j = 0; j <= n; j++) {
        const x = a + ((b - a) * j) / n;
        tower(c, x, l.gy(x), 24);
      }
    }
    if (q.m === 'fib') {
      c.strokeStyle = MED.fib.c;
      c.lineWidth = 2;
      c.beginPath();
      for (let x = a; x <= b; x += 2) {
        const y = l.gy(x) + 6;
        x === a ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke();
      if (q.E.hy) {
        c.strokeStyle = MED.mw.c;
        c.setLineDash([6, 12]);
        c.stroke();
        c.setLineDash([]);
      }
    }
  });
  c.restore();
  rack(c, X0 + 1, l.gy(X0) - 1, 17);
  rack(c, X1 - 1, l.gy(X1) - 1, 17);
  c.globalAlpha = 1;
  flag(c, l, base + 2, dead);
}
function airY(l, t) {
  const q = where(l.r, t),
    g = l.r.legs[q.li],
    x = J.x(t),
    gy = g.m === 'hf' ? l.gy(J.x(g.t0) + 5) * (1 - q.f) + l.gy(J.x(g.t1) - 5) * q.f : l.gy(x);
  if (g.m === 'mw') return gy - 23;
  if (g.m === 'fib') return gy + 6;
  const s = Math.abs(Math.sin(Math.PI * ((q.f * g.hops) % 1)));
  return gy - 4 - (gy - 4 - (l.top + 9)) * Math.min(1, s ** 0.62);
}
function laneGlass(c, l) {
  const r = l.r,
    X0 = J.L,
    X1 = J.x(r.ms),
    sea = l.y + 40,
    deep = l.y + l.h - 12;
  l.pts = [];
  c.font = `500 13px ${FONT}`;
  c.fillStyle = '#e6f2fb';
  c.fillText('By cable', X0, l.y + 17);
  const G = [];
  seaX(r, X0, X1, (x, p) => {
    const land = relief.land(p.lon, p.lat),
      m = relief.metres(p.lon, p.lat);
    G.push([
      x,
      land
        ? sea - 2 - Math.min(13, Math.sqrt(Math.max(0, m)) * 0.28)
        : sea + 5 + Math.sqrt(Math.max(0, -m) / 7000) * (deep - sea - 8),
      land,
    ]);
  });
  const D = G.map((g, i) => {
    let s = 0,
      n = 0;
    for (let j = -2; j <= 2; j++)
      if (G[i + j]) {
        s += G[i + j][1];
        n++;
      }
    return [g[0], s / n, g[2]];
  });
  c.save();
  c.beginPath();
  c.roundRect(X0, l.y + 24, X1 - X0, l.h - 26, 4);
  c.clip();
  wash(c, X0, l.y + 24, X1 - X0, 18, '#0d2f4d', '#123e60');
  wash(c, X0, sea, X1 - X0, deep - sea + 10, '#1f7aa3', '#0b2f50');
  c.fillStyle = '#3d5d74';
  c.beginPath();
  c.moveTo(X0, l.y + l.h);
  for (const [x, y] of D) c.lineTo(x, y);
  c.lineTo(X1, l.y + l.h);
  c.fill();
  c.strokeStyle = 'rgba(210,240,255,.7)';
  c.lineWidth = 1;
  c.beginPath();
  let pen = 0;
  for (const [x, , land] of D) {
    if (land) {
      pen = 0;
      continue;
    }
    pen++ ? c.lineTo(x, sea) : c.moveTo(x, sea);
  }
  c.stroke();
  const Y = (y, land) => (land ? y + 5 : y - 1);
  c.strokeStyle = MED.fib.c;
  c.lineWidth = 6;
  c.globalAlpha = 0.25;
  c.beginPath();
  D.forEach(([x, y, q], i) => (i ? c.lineTo(x, Y(y, q)) : c.moveTo(x, Y(y, q))));
  c.stroke();
  c.globalAlpha = 1;
  c.lineWidth = 2.2;
  c.stroke();
  c.fillStyle = '#fff';
  const rep = Math.max(16, ((X1 - X0) * 75) / r.len);
  let nx0 = X0 + rep;
  for (const [x, y, q] of D)
    if (!q && x >= nx0) {
      c.beginPath();
      c.arc(x, Y(y, q), 1.7, 0, 7);
      c.fill();
      nx0 = x + rep;
    }
  c.restore();
  let was = D[0]?.[2];
  for (const [x, , q] of D) {
    if (q !== was && x - X0 > 6 && X1 - x > 6) {
      c.fillStyle = '#071d33';
      c.strokeStyle = MED.fib.c;
      c.lineWidth = 1.6;
      c.beginPath();
      c.rect(x - 4, sea - 9, 8, 8);
      c.fill();
      c.stroke();
    }
    was = q;
  }
  l.yy = (x) => {
    const d = D[Math.max(0, Math.min(D.length - 1, Math.round((x - X0) / 1.5)))];
    return d ? Y(d[1], d[2]) : sea;
  };
  const deepest = Math.max(0, ...r.P.map((p) => -relief.metres(p.lon, p.lat)));
  if (deepest > 900 && X1 - X0 > 300) {
    const i = D.reduce((m, d, j) => (d[1] > D[m][1] ? j : m), 0),
      px = Math.max(X0 + 70, Math.min(X1 - 70, D[i][0]));
    c.font = `450 12px ${FONT}`;
    c.fillStyle = '#dff1fc';
    c.textAlign = 'center';
    c.fillText(`${(deepest / 1000).toFixed(1)} km deep`, px, l.y + l.h - 5);
    c.textAlign = 'left';
  }
  rack(c, X0 + 1, D[0][1] - 2, 17);
  rack(c, X1 - 1, D[D.length - 1][1] - 2, 17);
  flag(c, l, deep - 6);
}
function laneHits(c, l) {
  // arrival timeline for the shockwave
  const y = l.y + l.h - 22,
    max = Math.floor((l.h - 34) / 17),
    rows = [],
    names = [];
  c.strokeStyle = 'rgba(255,255,255,.5)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(J.L, y);
  c.lineTo(J.x(J.T), y);
  c.stroke();
  if (!J.deep) {
    let st = nice(J.T);
    while (J.x(st) - J.x(0) < 56) st *= 2;
    c.font = `450 12.5px ${FONT}`;
    c.fillStyle = '#9fc0d8';
    for (let t = 0; t <= J.T; t += st) {
      c.textAlign = t ? 'center' : 'left';
      c.fillText(t ? t + ' ms' : '0', J.x(t), y + 18);
    }
    c.textAlign = 'left';
  }
  c.font = `500 13px ${FONT}`;
  for (const h of [...live.R.hits].sort((p, q) => city[p.id].tier - city[q.id].tier || p.r.ms - q.r.ms)) {
    // the big hubs get their names first
    const X = J.x(h.r.ms),
      n = city[h.id].n,
      w = c.measureText(n).width;
    let k = 0;
    while (k < max && (rows[k] ??= []).some(([a, z]) => X + w + 8 > a && X - 4 < z)) k++;
    h.x = X;
    h.y = y;
    if (k < max) {
      rows[k].push([X, X + w + 4]);
      names.push([n, X + 3, y - 8 - k * 17]);
    }
    c.strokeStyle = MED[h.kind].c;
    c.globalAlpha = k < max ? 0.6 : 0.25;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(X, y);
    c.lineTo(X, y - 12 - Math.min(k, max) * 17);
    c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = MED[h.kind].c;
    c.beginPath();
    c.arc(X, y, 3.5, 0, 7);
    c.fill();
  }
  c.lineWidth = 4;
  c.strokeStyle = 'rgba(5,22,41,.95)';
  c.fillStyle = '#e6f2fb';
  for (const n of names) c.strokeText(...n);
  for (const n of names) c.fillText(...n);
}
export function drawJfx() {
  const c = kx,
    { w, h, x } = J;
  c.setTransform(live.dpr, 0, 0, live.dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const X = x(Math.min(S.t, J.T));
  if (S.t <= J.T && (J.deep || !J.lanes[0].r)) {
    c.strokeStyle = 'rgba(255,255,255,.4)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(X, J.deep ? 22 : 0);
    c.lineTo(X, h);
    c.stroke();
  }
  const now = performance.now();
  for (const l of J.lanes) {
    if (l.k === 'hits') {
      for (const q of live.R.hits) if (q.r.ms <= S.t) glow(c, q.x, q.y, 11, MED[q.kind].c);
      continue;
    }
    const t = Math.min(S.t, l.r.ms),
      px = J.at(l.r, t),
      dead = l.r === live.R.dead || (l.k === 'wish' && wishDead(l.r)),
      yf = !J.deep
        ? (s) => slimY(l, s)
        : l.k === 'air' || l.k === 'wish'
          ? (s) => airY(l, s)
          : l.k === 'glass'
            ? (s) => l.yy(x(s))
            : l.k === 'sat'
              ? (s) => satY(l, s)
              : () => l.y + 22,
      col = (s) =>
        l.k === 'light'
          ? '#ffffff'
          : l.k === 'sat'
            ? MED.sat.c
            : ((g) => MED[g.E.hy ? 'mw' : g.m].c)(l.r.legs[where(l.r, s).li]);
    if (l.k === 'air' && J.deep) {
      if (!SCEN[S.sc].mw)
        for (const g of (dead ? l.r : live.R.dead || l.r).legs)
          if (g.m === 'mw' && dead) {
            c.strokeStyle = 'rgba(200,230,255,.8)';
            c.lineWidth = 1;
            c.beginPath();
            const a = x(g.t0),
              b = x(g.t1);
            for (let i = 0; i < (b - a) / 5; i++) {
              const f = (now / 500 + i * 0.37) % 1,
                X = a + ((i * 5.3) % (b - a)),
                Y = l.top + f * (l.base - l.top - 6);
              c.moveTo(X, Y);
              c.lineTo(X - 2, Y + 7);
            }
            c.stroke();
          }
      if (!SCEN[S.sc].hf && dead)
        for (const g of l.r.legs)
          if (g.m === 'hf') {
            const a = x(g.t0),
              b = x(g.t1);
            for (let q = 0; q < 3; q++) {
              c.strokeStyle = ['#ff5c8a', '#cfc2ff', '#ffb877'][q];
              c.globalAlpha = 0.5;
              c.lineWidth = 2;
              c.beginPath();
              for (let X = a; X <= b; X += 5) {
                const Y =
                  l.top + 8 + q * 4 + 5 * Math.sin(X * 0.07 + now / 240 + q * 2) * Math.sin(X * 0.023 + now / 700);
                X === a ? c.moveTo(X, Y) : c.lineTo(X, Y);
              }
              c.stroke();
            }
            c.globalAlpha = 1;
          }
    }
    if (dead) continue;
    const n = 22,
      span = (J.deep ? J.T : l.r.ms) * 0.07;
    let p = null;
    for (let i = 0; i <= n; i++) {
      const s = t - span * (1 - i / n);
      if (s < 0) continue;
      const q = [J.at(l.r, s), yf(s)];
      if (p) {
        c.globalAlpha = (i / n) ** 2;
        c.strokeStyle = col(s);
        c.lineWidth = 1 + ((J.deep ? 4 : 2.5) * i) / n;
        c.beginPath();
        c.moveTo(...p);
        c.lineTo(...q);
        c.stroke();
      }
      p = q;
    }
    c.globalAlpha = 1;
    const Y = yf(t);
    glow(c, px, Y, J.deep ? 15 : 11, col(t));
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(px, Y, J.deep ? 3.8 : 3, 0, 7);
    c.fill();
  }
}
