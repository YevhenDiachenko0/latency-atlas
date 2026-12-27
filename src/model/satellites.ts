import times from '../data/satellite-times.json' with { type: 'json' };
import { C, flat, RAD, RE, vec } from './geometry.ts';
import { at } from './routes.ts';

export const SATMS = times;
// A simulated constellation: Starlink's first 550 km shell, 72 orbital planes of 22 satellites at 53 degrees.
// Neighboring planes are staggered by the value that keeps all satellites farthest apart: 71 km at the closest pass. The next best value gives 58 km.
// Best case: lasers may aim at any satellite in sight. Usual layout in studies: a fixed grid of four neighbors, one in front, one behind and one on each side. Travel time only.
export const SAT = {
  planes: 72,
  per: 22,
  inc: 53 * RAD,
  alt: 550,
  phase: -7,
  min: 25 * RAD,
  speed: 40,
  n: 72 * 22,
  t: 0,
};
SAT.r = 6378.137 + SAT.alt;
SAT.up = SAT.r / RE - 1;
SAT.period = 2 * Math.PI * Math.sqrt(SAT.r ** 3 / 398600.4418);
SAT.xyz = new Float32Array(SAT.n * 3);
SAT.nb = Array.from({ length: SAT.n }, (_, i) => {
  const p = Math.floor(i / SAT.per),
    s = i % SAT.per,
    at = (q, r) => {
      let k = r;
      if (q >= SAT.planes) {
        q -= SAT.planes;
        k += SAT.phase;
      }
      if (q < 0) {
        q += SAT.planes;
        k -= SAT.phase;
      }
      return q * SAT.per + (((k % SAT.per) + SAT.per) % SAT.per);
    };
  return [at(p, s + 1), at(p, s - 1), at(p + 1, s), at(p - 1, s)];
});
export function moveSats(t, out = SAT.xyz) {
  // positions in the rotating Earth frame, seconds since the start
  const w = (2 * Math.PI) / SAT.period,
    spin = 7.2921159e-5 * t,
    ci = Math.cos(SAT.inc),
    si = Math.sin(SAT.inc);
  for (let p = 0, i = 0; p < SAT.planes; p++) {
    const O = (p / SAT.planes) * 2 * Math.PI - spin,
      cO = Math.cos(O),
      sO = Math.sin(O);
    for (let s = 0; s < SAT.per; s++, i++) {
      const u = 2 * Math.PI * (s / SAT.per + (p * SAT.phase) / SAT.n) + w * t,
        cu = Math.cos(u),
        su = Math.sin(u);
      out[i * 3] = SAT.r * (cO * cu - sO * su * ci);
      out[i * 3 + 1] = SAT.r * (sO * cu + cO * su * ci);
      out[i * 3 + 2] = SAT.r * su * si;
    }
  }
  return out;
}
const ROUND = flat * (2 - flat);
const LOWEST = 6378.137 + 80;
const SIGHT = 2 * Math.sqrt(SAT.r ** 2 - LOWEST ** 2); // a beam stays 80 km above the ground, so two satellites see each other up to about 5,000 km apart
function ground(id) {
  // a city on the real, slightly flattened Earth: its place in km from the center, and the direction straight up
  const n = vec(...at(id)),
    N = 6378.137 / Math.sqrt(1 - ROUND * n[2] ** 2);
  return [[n[0] * N, n[1] * N, n[2] * N * (1 - ROUND)], n];
}
export function satRoute(a, b, X, grid) {
  // shortest path in km: up, laser hops, down. Lasers may aim at any satellite in sight, or keep a fixed grid of four
  const smin = Math.sin(SAT.min),
    see = ([G, n]) => {
      const o = [];
      for (let i = 0; i < SAT.n; i++) {
        const x = X[i * 3] - G[0],
          y = X[i * 3 + 1] - G[1],
          z = X[i * 3 + 2] - G[2],
          d = Math.hypot(x, y, z);
        if (d < 1300 && (x * n[0] + y * n[1] + z * n[2]) / d > smin) o.push([i, d]);
      }
      return o;
    };
  const end0 = ground(b),
    B = end0[0],
    R = Math.hypot(...B),
    up = see(ground(a)),
    dn = new Map(see(end0));
  if (!up.length || !dn.size) return null;
  const rest = (i) => {
    const x = X[i * 3],
      y = X[i * 3 + 1],
      z = X[i * 3 + 2],
      g = Math.acos(Math.min(1, (x * B[0] + y * B[1] + z * B[2]) / (SAT.r * R))) - 0.03 - Math.acos(LOWEST / SAT.r);
    return Math.max(Math.hypot(x - B[0], y - B[1], z - B[2]), g > 0 ? LOWEST * g + SIGHT / 2 : 0);
  }; // never more than what remains: around the Earth, not through it
  const D = new Float64Array(SAT.n).fill(1e9),
    prev = new Int32Array(SAT.n).fill(-1),
    done = new Uint8Array(SAT.n),
    h = [];
  const push = (d, i) => {
      h.push([d, i]);
      let k = h.length - 1;
      while (k) {
        const q = (k - 1) >> 1;
        if (h[q][0] <= h[k][0]) break;
        [h[q], h[k]] = [h[k], h[q]];
        k = q;
      }
    },
    pop = () => {
      const t = h[0],
        l = h.pop();
      if (h.length) {
        h[0] = l;
        let k = 0;
        for (;;) {
          let c = 2 * k + 1;
          if (c >= h.length) break;
          if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++;
          if (h[k][0] <= h[c][0]) break;
          [h[k], h[c]] = [h[c], h[k]];
          k = c;
        }
      }
      return t;
    };
  let best = 1e9,
    end = -1;
  const go = (i, j) => {
    const x = X[i * 3] - X[j * 3],
      y = X[i * 3 + 1] - X[j * 3 + 1],
      z = X[i * 3 + 2] - X[j * 3 + 2],
      s = x * x + y * y + z * z;
    if (s > SIGHT * SIGHT) return;
    const e = D[i] + Math.sqrt(s);
    if (e < D[j]) {
      const q = e + rest(j);
      if (q < best) {
        D[j] = e;
        prev[j] = i;
        push(q, j);
      }
    }
  };
  for (const [i, d] of up) {
    D[i] = d;
    push(d + rest(i), i);
  }
  while (h.length) {
    const [q, i] = pop();
    if (done[i]) continue;
    if (q >= best) break;
    done[i] = 1;
    if (dn.has(i) && D[i] + dn.get(i) < best) {
      best = D[i] + dn.get(i);
      end = i;
    }
    if (grid) for (const j of SAT.nb[i]) go(i, j);
    else for (let j = 0; j < SAT.n; j++) if (!done[j]) go(i, j);
  }
  if (end < 0) return null;
  const ids = [];
  for (let i = end; i >= 0; i = prev[i]) ids.unshift(i);
  return { km: best, ids };
}
export function satPath(a, b, X = SAT.xyz, ids, grid) {
  // the best chain, or a given one, as a drawable route
  const q = ids ? { ids } : satRoute(a, b, X, grid);
  if (!q) return null;
  const N = [
      [...at(a), 0],
      ...q.ids.map((i) => {
        const x = X[i * 3],
          y = X[i * 3 + 1],
          z = X[i * 3 + 2];
        return [Math.atan2(y, x) / RAD, Math.asin(z / SAT.r) / RAD, SAT.up, x, y, z];
      }),
      [...at(b), 0],
    ],
    c = N.map((n) => (n[3] !== undefined ? n.slice(3) : vec(n[0], n[1]).map((v) => v * RE))),
    m = c.slice(),
    P = [];
  let d = 0; // c is drawn on a round Earth, m is measured on the real one
  m[0] = ground(a)[0];
  m[m.length - 1] = ground(b)[0];
  for (let i = 0; i < N.length; i++) {
    if (i) {
      const s = Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1], m[i][2] - m[i - 1][2]);
      const cut = Math.max(6, Math.ceil(s / 300));
      for (let k = 1; k <= cut; k++) {
        const f = k / cut,
          x = c[i - 1].map((v, m) => v + (c[i][m] - v) * f),
          r = Math.hypot(...x);
        P.push({
          lon: Math.atan2(x[1], x[0]) / RAD,
          lat: Math.asin(x[2] / r) / RAD,
          alt: r / RE - 1,
          t: (d + s * f) / C,
          li: 0,
          f: 0,
        });
      }
      d += s;
    } else P.push({ lon: N[0][0], lat: N[0][1], alt: 0, t: 0, li: 0, f: 0 });
  }
  const ms = d / C;
  return {
    ms,
    ids: q.ids,
    len: d,
    sats: q.ids.length,
    N,
    P,
    legs: [{ m: 'sat', from: a, to: b, ms, t0: 0, t1: ms, len: d, hops: q.ids.length, E: { m: 'sat', geo: d } }],
  };
}
// Median, lowest and highest one-way time over 40 snapshots, worked out beforehand with satRoute (see satms.js).
export function satStats(a, b) {
  const v = SATMS[a + '-' + b] || SATMS[b + '-' + a];
  return v ? { ms: v[0], lo: v[1], hi: v[2], grid: v[3], len: v[0] * C } : null;
}
const ahead = new Float32Array(SAT.n * 3);
export function nextChain(a, b, t, ids, grid) {
  // seconds until another chain of satellites becomes the quickest
  for (let s = 1; s <= 60; s++) {
    moveSats(t + s, ahead);
    const q = satRoute(a, b, ahead, grid);
    if (q && q.ids.join() !== ids.join()) return s;
  }
  return 60;
}
