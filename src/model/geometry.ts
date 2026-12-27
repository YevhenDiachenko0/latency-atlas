// Draws the Earth with WebGL2 and holds the camera and the projection that every other layer shares.
// Two views, blended by cam.m: 0 = flat Equal Earth map, 1 = globe.
export const RAD = Math.PI / 180;
export const wrap = (d) => ((((d + 540) % 360) + 360) % 360) - 180;
// Turns the link list in data.js into routes. All times are one way, in milliseconds.
export const C = 299.792458;
export const AIR = C / 1.0003;
export const GLASS = C / 1.468;
export const RE = 6371.0088;
export const vec = (lon, lat) => {
  const a = lon * RAD,
    b = lat * RAD;
  return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
};
export const ang = (p, q) => {
  const [a, b, c] = vec(...p),
    [d, e, f] = vec(...q);
  return Math.atan2(Math.hypot(b * f - c * e, c * d - a * f, a * e - b * d), a * d + b * e + c * f);
};
export const flat = 1 / 298.257223563;
const low = (la) => Math.atan((1 - flat) * Math.tan(la * RAD)) / RAD;
export function km(p, q) {
  // the shortest way over the real, slightly flattened Earth: Vincenty's formula on the WGS 84 ellipsoid
  const L = wrap(q[0] - p[0]) * RAD,
    u = low(p[1]) * RAD,
    v = low(q[1]) * RAD,
    su = Math.sin(u),
    cu = Math.cos(u),
    sv = Math.sin(v),
    cv = Math.cos(v);
  let l = L,
    s,
    c,
    w,
    a,
    m;
  for (let i = 0; i < 500; i++) {
    const x = Math.sin(l),
      y = Math.cos(l);
    s = Math.hypot(cv * x, cu * sv - su * cv * y);
    if (s < 1e-12) return 0;
    c = su * sv + cu * cv * y;
    w = Math.atan2(s, c);
    const z = (cu * cv * x) / s;
    a = 1 - z * z;
    m = a > 1e-12 ? c - (2 * su * sv) / a : 0;
    const k = (flat / 16) * a * (4 + flat * (4 - 3 * a)),
      n = L + (1 - k) * flat * z * (w + k * s * (m + k * c * (2 * m * m - 1))),
      d = Math.abs(n - l);
    l = n;
    if (d < 1e-12) break;
  }
  const h = a * (1 / (1 - flat) ** 2 - 1),
    A = 1 + (h / 16384) * (4096 + h * (h * (320 - 175 * h) - 768)),
    B = (h / 1024) * (256 + h * (h * (74 - 47 * h) - 128));
  return (
    6378.137 *
    (1 - flat) *
    A *
    (w - B * s * (m + (B / 4) * (c * (2 * m * m - 1) - (B / 6) * m * (4 * s * s - 3) * (4 * m * m - 3))))
  );
}
export function gc(p, q, n) {
  // n+1 points along the great circle
  const a = vec(...p),
    b = vec(...q),
    w = ang(p, q),
    s = Math.sin(w),
    o = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      u = s < 1e-9 ? 1 - f : Math.sin((1 - f) * w) / s,
      v = s < 1e-9 ? f : Math.sin(f * w) / s,
      x = a[0] * u + b[0] * v,
      y = a[1] * u + b[1] * v,
      z = a[2] * u + b[2] * v;
    o.push([Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]);
  }
  return o;
}
export function dense(via) {
  const pts = [via[0]],
    cum = [0];
  for (let i = 1; i < via.length; i++) {
    const d = km(via[i - 1], via[i]),
      n = Math.max(1, Math.min(90, Math.ceil(d / Math.max(12, Math.min(45, d / 24))))),
      g = gc(via[i - 1], via[i], n);
    for (let j = 1; j <= n; j++) {
      pts.push(g[j]);
      cum.push(cum[cum.length - 1] + d / n);
    }
  }
  return { pts, cum, km: cum[cum.length - 1] };
}
function soft(via) {
  // cut the corners twice (Chaikin), ends stay put
  let p = via;
  for (let k = 0; k < 2; k++) {
    const o = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const g = gc(p[i], p[i + 1], 4);
      if (i) o.push(g[1]);
      if (i < p.length - 2) o.push(g[3]);
    }
    o.push(p[p.length - 1]);
    p = o;
  }
  return p;
}
export const drawn = (w) => {
  const g = dense(w);
  if (w.length < 3) return g;
  const q = dense(soft(w)),
    f = g.km / q.km;
  return { pts: q.pts, cum: q.cum.map((v) => v * f), km: g.km };
}; // round corners, but the length of the straight pieces
