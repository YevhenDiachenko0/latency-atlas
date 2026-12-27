import { RAD, wrap } from '../model/geometry.ts';

const A1 = 1.340264;
const A2 = -0.081106;
const A3 = 0.000893;
const A4 = 0.003796;
const M = Math.sqrt(3) / 2;
export const eeY = (la) => {
  const t = Math.asin(M * Math.sin(la)),
    q = t * t,
    s = q * q * q;
  return t * (A1 + A2 * q + s * (A3 + A4 * q));
};
export const eeX = (dl, la) => {
  const t = Math.asin(M * Math.sin(la)),
    q = t * t,
    s = q * q * q;
  return (dl * Math.cos(t)) / (M * (A1 + 3 * A2 * q + s * (7 * A3 + 9 * A4 * q)));
};
export const cam = { lon: -40, lat: 25, k: 300, ox: 0, oy: 0, m: 0, r: 0, cx: 400, cy: 300, w: 800, h: 600 };
// lon/lat in degrees, alt in Earth radii. Writes into out: x, y in CSS px and v, 1 when it faces the viewer.
export function project(lon, lat, alt, out) {
  const dl = wrap(lon - cam.lon) * RAD,
    la = lat * RAD,
    la0 = cam.lat * RAD,
    m = cam.m,
    k = cam.k;
  let fx = 0,
    fy = 0,
    gx = 0,
    gy = 0,
    v = 1;
  if (m < 1) {
    fx = eeX(dl, la);
    fy = eeY(la) - eeY(la0) + alt * 1.15;
  }
  if (m > 0) {
    const r = 1 + alt,
      cl = Math.cos(la),
      z = Math.sin(la0) * Math.sin(la) + Math.cos(la0) * cl * Math.cos(dl);
    const ax = r * cl * Math.sin(dl),
      ay = r * (Math.cos(la0) * Math.sin(la) - Math.sin(la0) * cl * Math.cos(dl)),
      cr = Math.cos(cam.r),
      sr = Math.sin(cam.r);
    gx = ax * cr - ay * sr - cam.ox;
    gy = ax * sr + ay * cr - cam.oy;
    if (z < 0 && m > 0.5 && (gx + cam.ox) ** 2 + (gy + cam.oy) ** 2 < 1.0005) v = 0;
  }
  out.x = cam.cx + k * (fx * (1 - m) + gx * m);
  out.y = cam.cy - k * (fy * (1 - m) + gy * m);
  out.v = v;
  out.d = dl;
  return out;
}
