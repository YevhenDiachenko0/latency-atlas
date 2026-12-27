import { VEC } from '../map/land.ts';
import { RAD } from '../model/geometry.ts';
import { city, route, where } from '../model/routes.ts';
import { moveSats, nextChain, SAT, SATMS, satPath, satStats } from '../model/satellites.ts';
import { esc, fmt, rough, tm } from '../text/format.ts';
import { $, calm } from './dom.ts';
import { live } from './state.ts';

// ---------- sections under the map
const KSPACE = ['lon-jnb', 'nyc-tyo', 'nyc-lon', 'chi-nyc'];
let ALLP = null;
export function space() {
  // how much added delay satellites can afford
  const x = +$('lag').value;
  ALLP ??= Object.entries(SATMS).map(([k, v]) => {
    const [a, b] = k.split('-');
    return [v[0], route(a, b, 'clear').ms, v[3]];
  });
  const count = (d) => ALLP.filter((p) => p[live.aim * 2] + d < p[1]).length,
    win = count(x),
    hard = count(7.5),
    tot = ALLP.length,
    rows = KSPACE.map((k) => {
      const [a, b] = k.split('-'),
        q = satStats(a, b),
        r = route(a, b, 'clear');
      return { k, a, b, s: live.aim ? q.grid : q.ms, r };
    }),
    T = Math.max(...rows.map((q) => Math.max(q.r.ms, q.s + 20, satStats(q.a, q.b).grid + 20)));
  $('lagv').textContent = x ? '+' + x + ' ms' : 'none';
  $('lag').style.setProperty('--v', x * 5 + '%');
  $('won').innerHTML =
    `<b>${win.toLocaleString('en-GB')}</b> <span>of ${tot.toLocaleString('en-GB')} city pairs more than 1,000 km apart would be faster by satellite than on the best route we know.${x === 7.5 ? '' : ` With 7.5 ms of extra delay it’s ${hard.toLocaleString('en-GB')}.`}</span>`;
  const via = (r) =>
      'by ' +
      [
        ...new Set(
          r.legs.map((l) => (l.E.hy ? 'cable and radio' : { mw: 'tower', hf: 'shortwave', fib: 'cable' }[l.m])),
        ),
      ].join(' and '),
    gain = (q) => {
      const d = q.r.ms - q.s - x;
      return `${q.r.lim ? (d > 0 ? 'up to ' : 'at least ') : rough(q.r) ? 'about ' : ''}${fmt(Math.abs(d))} ${d > 0 ? 'faster' : 'slower'}`;
    };
  $('duel').innerHTML = rows
    .map(
      (q) =>
        `<li class="${q.s + x < q.r.ms ? 'win' : ''}"><button type="button" data-p="${q.k}">${esc(city[q.a].n)} to ${esc(city[q.b].n)}</button><span class="ld">${gain(q)}</span><div><p>${q.r.legs.map((l) => `<i style="--f:${l.ms / T};background:${l.E.hy ? 'repeating-linear-gradient(90deg,#0a5c93 0 9px,#c81e54 9px 14px)' : { mw: '#c81e54', hf: '#a8480a', fib: '#0a5c93' }[l.m]}"></i>`).join('')}<b>${tm(q.r)}</b> ${via(q.r)}</p><p class="s"><i style="--f:${q.s / T}"></i><i class="x" style="--f:${x / T}"></i>${q.r.ms > q.s + x ? `<i class="gap" style="--f:${(q.r.ms - q.s - x) / T}"></i>` : ''}<b>${fmt(q.s + x)}</b> by satellite, simulated</p></div></li>`,
    )
    .join('');
}
export function orb() {
  // satellites over a small globe, drawn only while it is on screen
  const cv = $('orb'),
    c = cv.getContext('2d'),
    X = new Float32Array(SAT.n * 3),
    sea = route('lon', 'jnb', 'both'),
    q = satStats('lon', 'jnb');
  let on = false,
    t0 = 0,
    st = 1200,
    path = null,
    w = 0;
  const P = (lo, la, h, o) => {
      const dl = (lo - 17) * RAD,
        a = la * RAD,
        l0 = 13 * RAD,
        r = (1 + h) * w * 0.43,
        z = Math.sin(l0) * Math.sin(a) + Math.cos(l0) * Math.cos(a) * Math.cos(dl);
      o.x = w / 2 + r * Math.cos(a) * Math.sin(dl);
      o.y = w / 2 - r * (Math.cos(l0) * Math.sin(a) - Math.sin(l0) * Math.cos(a) * Math.cos(dl));
      o.z = z;
      return o;
    },
    o = {};
  const run = (pts, col, lw, dash) => {
    let pen = 0;
    c.beginPath();
    for (const p of pts) {
      P(p.lon ?? p[0], p.lat ?? p[1], p.alt || 0, o);
      if (o.z < 0) {
        pen = 0;
        continue;
      }
      pen++ ? c.lineTo(o.x, o.y) : c.moveTo(o.x, o.y);
    }
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.setLineDash(dash || []);
    c.stroke();
    c.setLineDash([]);
  };
  const dot = (r, t, col) => {
    if (t < 0 || t > r.ms) t = Math.max(0, Math.min(r.ms, t));
    const p = where(r, t);
    P(p.lon, p.lat, p.alt, o);
    c.fillStyle = col;
    c.beginPath();
    c.arc(o.x, o.y, 8, 0, 7);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(o.x, o.y, 4, 0, 7);
    c.fill();
  };
  let ct = 0,
    hd = null,
    was = live.aim;
  const FLY = 5200,
    MOVE = 2600; // the sky stands still during a flight, then runs ahead to the next chain
  const draw = (now) => {
    if (!on) return;
    requestAnimationFrame(draw);
    if (now - t0 < 30) return;
    const dt = Math.min(80, now - t0);
    t0 = now;
    const d = Math.min(2, devicePixelRatio || 1),
      W = cv.clientWidth;
    if (W !== w || cv.width !== Math.round(W * d)) {
      w = W;
      cv.width = cv.height = Math.round(W * d);
    }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, w, w);
    if (!path) {
      moveSats(st, X);
      path = satPath('lon', 'jnb', X, null, live.aim);
    }
    if (live.aim !== was) {
      was = live.aim;
      path = satPath('lon', 'jnb', X, null, live.aim);
      hd = null;
      ct = 0;
    }
    if (!calm) ct += dt;
    if (ct > FLY) {
      hd ??= { t0: st, ids: path.ids, s: nextChain('lon', 'jnb', st, path.ids, live.aim) };
      const u = Math.min(1, (ct - FLY) / MOVE / 0.7),
        e = u * u * (3 - 2 * u);
      moveSats((st = hd.t0 + hd.s * e), X);
      if (u < 1) path = satPath('lon', 'jnb', X, hd.ids);
      else if (!hd.done) {
        hd.done = 1;
        path = satPath('lon', 'jnb', X, null, live.aim);
      }
      if (ct > FLY + MOVE) {
        ct = 0;
        hd = null;
      }
    }
    const sats = (back) => {
      c.fillStyle = back ? 'rgba(75,43,184,.28)' : '#4b2bb8';
      for (let i = 0; i < SAT.n; i++) {
        P(Math.atan2(X[i * 3 + 1], X[i * 3]) / RAD, Math.asin(X[i * 3 + 2] / SAT.r) / RAD, SAT.up, o);
        if (o.z < 0 === back) c.fillRect(o.x - 1.2, o.y - 1.2, 2.4, 2.4);
      }
    };
    sats(true);
    c.fillStyle = '#b5a3f5';
    c.beginPath();
    c.arc(w / 2, w / 2, w * 0.43, 0, 7);
    c.fill();
    if (VEC) for (const l of VEC.c) run(l.p, 'rgba(29,17,69,.62)', 1);
    sats(false);
    run(sea.P, '#0a5c93', 3);
    if (path) {
      run(path.P, '#fff', 5);
      run(path.P, '#4b2bb8', 2.5);
    }
    const T = Math.max(sea.ms, q.grid + 20) * 1.12,
      t = calm ? T : Math.min(1, ct / FLY) * T;
    dot(sea, t, '#0a5c93');
    if (path) dot(path, ((t - +$('lag').value) * path.ms) / (live.aim ? q.grid : q.ms), '#4b2bb8');
  };
  new IntersectionObserver((e) => {
    const v = e[e.length - 1].isIntersecting;
    if (v && !on) {
      on = true;
      requestAnimationFrame(draw);
    }
    on = v;
  }).observe(cv);
}
