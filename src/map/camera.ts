import { ang, RAD, vec, wrap } from '../model/geometry.ts';
import { at, city } from '../model/routes.ts';
import { o1 } from '../ui/canvas.ts';
import { $, calm, wide } from '../ui/dom.ts';
import { live, S } from '../ui/state.ts';
import { cam, eeX, eeY, project } from './projection.ts';

// ---------- camera
const free = () => {
  const w = wide.matches;
  return {
    l: 44,
    r: cam.w - (w ? $('card').offsetWidth + 40 : 44),
    t: $('head').offsetHeight + (w ? 44 : 34),
    b: cam.h - (w ? $('foot').offsetHeight + 72 : 24),
  };
};
function fit(pts, tilt = 22) {
  // camera that shows all points inside the free part of the stage
  const f = free(),
    W = f.r - f.l,
    H = f.b - f.t,
    save = { ...cam },
    keep = S.view,
    c = { ...cam, r: 0, cx: (f.l + f.r) / 2, cy: (f.t + f.b) / 2 },
    kx0 = Math.max(W, H) * (S.mode === 'trade' && live.R.light.len < 200 ? 11 : 5.6);
  const box = () => {
    let a = 1e9,
      b = -1e9,
      p = 1e9,
      q = -1e9;
    for (const s of pts) {
      project(s[0], s[1], s[2] || 0, o1);
      if (!o1.v) continue;
      a = Math.min(a, o1.x);
      b = Math.max(b, o1.x);
      p = Math.min(p, o1.y);
      q = Math.max(q, o1.y);
    }
    return [a, b, p, q];
  };
  if (keep < 0.5) {
    let u = pts[0][0],
      lo = u,
      hi = u,
      la = 90,
      lb = -90;
    for (const p of pts) {
      u += wrap(p[0] - u);
      lo = Math.min(lo, u);
      hi = Math.max(hi, u);
      la = Math.min(la, p[1]);
      lb = Math.max(lb, p[1]);
    }
    if (hi - lo > 300) {
      lo = -170;
      hi = 190;
    }
    c.lon = wrap((lo + hi) / 2);
    c.lat = (la + lb) / 2;
    Object.assign(cam, c, { m: 0, k: 1, ox: 0, oy: 0, cx: 0, cy: 0 });
    const b = box();
    c.k = Math.min(W / Math.max(0.02, b[1] - b[0]), H / Math.max(0.02, b[3] - b[2]), kx0) * 0.93;
    const my = -(b[2] + b[3]) / 2 + eeY(c.lat * RAD);
    let l0 = -80,
      l1 = 80;
    for (let i = 0; i < 30; i++) {
      const mid = (l0 + l1) / 2;
      eeY(mid * RAD) < my ? (l0 = mid) : (l1 = mid);
    }
    c.lat = l0;
    c.ox = c.oy = 0;
    c.k = Math.max(c.k, Math.min(cam.w / 5.6, c.k * 1.06));
  } else {
    const s = [0, 0, 0];
    for (const p of pts) {
      const v = vec(p[0], p[1]);
      s[0] += v[0];
      s[1] += v[1];
      s[2] += v[2];
    }
    const mid = [Math.atan2(s[1], s[0]) / RAD, Math.atan2(s[2], Math.hypot(s[0], s[1])) / RAD];
    let far = 0;
    for (const p of pts) far = Math.max(far, ang(mid, p) / RAD);
    const lean = tilt + (S.mode === 'trade' ? 26 * Math.max(0, Math.min(1, (far - 6) / 9)) : 0);
    c.lon = mid[0];
    c.lat = Math.max(-60, mid[1] - Math.max(0, Math.min(lean, 72 - far)));
    let top = -1;
    for (let q = -45; q <= 45; q += 5) {
      // turn the globe a little when that shows the route larger
      Object.assign(cam, c, { m: 1, k: 1, ox: 0, oy: 0, cx: 0, cy: 0, r: q * RAD });
      const b = box(),
        k = Math.min(W / Math.max(0.02, b[1] - b[0]), H / Math.max(0.02, b[3] - b[2]), kx0) * 0.92,
        v = k * (1 - Math.abs(q) * 0.004);
      if (v > top) {
        top = v;
        Object.assign(c, { k, r: q * RAD, ox: (b[0] + b[1]) / 2, oy: -(b[2] + b[3]) / 2 });
      }
    }
    c.k = Math.max(c.k, Math.min(W * 0.5, H * 0.62));
  }
  Object.assign(cam, save);
  return { lon: c.lon, lat: c.lat, k: c.k, ox: c.ox, oy: c.oy, cx: c.cx, cy: c.cy, r: c.r };
}
export function home() {
  // the whole Earth; on wide screens the flat map may slide a little under the card, where only the Pacific is
  const f = free(),
    W = f.r - f.l,
    H = f.b - f.t,
    cx = (f.l + f.r) / 2,
    big = wide.matches ? 1.12 : 1;
  if (S.view < 0.5) {
    const k = Math.min((W * big) / 5.45, H / 2.35);
    return { r: 0, lon: 12, lat: 8, k, ox: 0, oy: 0, cx: Math.max(cx, f.l + k * 2.72), cy: (f.t + f.b) / 2 };
  }
  return { r: 0, lon: cam.lon, lat: 24, k: Math.min(W * 0.47, H * 0.56), ox: 0, oy: 0, cx, cy: (f.t + f.b) / 2 };
}
const REGION = {
  world: null,
  us: [
    [-119, 33.5],
    [-123, 48.5],
    [-79, 44.5],
    [-74, 40.4],
    [-77.5, 38.6],
    [-88.5, 41.5],
  ],
  eu: [
    [-4.5, 40],
    [18.5, 59.6],
    [9.2, 45],
    [-1, 51.8],
    [13, 50],
  ],
  asia: [
    [140, 36],
    [104, 1],
    [114, 22],
    [121, 31.5],
  ],
};
export const target = () =>
  S.mode === 'trade'
    ? fit(framePts())
    : S.mode === 'radio' && REGION[S.region]
      ? fit(REGION[S.region], 10)
      : S.mode === 'radio' && S.view
        ? ((h) => ({
            ...h,
            lon: -78,
            lat: 58,
            ...(wide.matches ? { k: h.k * 0.94, cy: h.cy + 22 } : cam.w > 500 ? { k: h.k * 0.9, cy: h.cy + 18 } : {}),
          }))(home())
        : { ...home(), ...(S.view ? { lon: city[S.a].lon, lat: city[S.a].lat * 0.5 } : {}) };
export function go(to, ms = 1500) {
  if (calm) ms = 1;
  const d = Math.hypot(wrap(to.lon - cam.lon), to.lat - cam.lat);
  live.fly = { from: { ...cam }, to: { m: S.view, r: 0, ...to }, t: 0, ms, dip: Math.min(0.55, d / 260) };
}
export function stepFly(dt) {
  const f = live.fly;
  f.t = Math.min(1, f.t + dt / f.ms);
  const e = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2,
    L = (p, q) => p + (q - p) * e;
  cam.lon = wrap(f.from.lon + wrap(f.to.lon - f.from.lon) * e);
  for (const k of ['lat', 'ox', 'oy', 'cx', 'cy', 'm', 'r']) cam[k] = L(f.from[k], f.to[k]);
  cam.k = Math.exp(L(Math.log(f.from.k), Math.log(f.to.k))) * (1 - f.dip * Math.sin(Math.PI * e));
  if (f.t >= 1) live.fly = null;
  live.dirty = true;
}
function framePts() {
  const p = [];
  for (const r of S.mode === 'trade' ? [live.R.light, live.R.best, live.R.glass, live.R.live] : [])
    if (r) for (let i = 0; i < r.P.length; i += 3) p.push([r.P[i].lon, r.P[i].lat, r.P[i].alt]);
  if (S.mode === 'trade') for (const id of [S.a, S.b]) p.push(at(id));
  return p;
}
export const frame = (ms) => go(target(), ms);
export function unproject(x, y) {
  // screen to longitude and latitude, or null off the Earth
  const gx = (x - cam.cx) / cam.k + cam.ox * cam.m,
    gy = -(y - cam.cy) / cam.k + cam.oy * cam.m;
  if (cam.m > 0.5) {
    const a = gx * Math.cos(cam.r) + gy * Math.sin(cam.r),
      b = -gx * Math.sin(cam.r) + gy * Math.cos(cam.r),
      q = a * a + b * b;
    if (q > 1) return null;
    const c = Math.sqrt(1 - q),
      l0 = cam.lat * RAD;
    return [
      wrap(cam.lon + Math.atan2(a, c * Math.cos(l0) - b * Math.sin(l0)) / RAD),
      Math.asin(c * Math.sin(l0) + b * Math.cos(l0)) / RAD,
    ];
  }
  const Y = gy + eeY(cam.lat * RAD);
  let lo = -Math.PI / 2,
    hi = Math.PI / 2;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    eeY(m) < Y ? (lo = m) : (hi = m);
  }
  return [wrap(cam.lon + gx / eeX(1, lo) / RAD), lo / RAD];
}
