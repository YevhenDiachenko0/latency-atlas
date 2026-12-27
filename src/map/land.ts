import { ang, RAD } from '../model/geometry.ts';
import { o1 } from '../ui/canvas.ts';
import { unproject } from './camera.ts';
import { earth } from './earth.ts';
import { split } from './network.ts';
import { cam, project } from './projection.ts';

export const SEAS = [
  ['Atlantic Ocean', -38, 31],
  ['Pacific Ocean', -138, 23],
  ['Pacific Ocean', 165, 21],
  ['Pacific Ocean', -125, -15],
  ['Atlantic Ocean', -45, 22],
  ['Indian Ocean', 78, -20],
  ['Southern Atlantic', -18, -28],
  ['Southern Atlantic', -13, -20],
  ['Arctic Ocean', -4, 71],
];
export let VEC = null;
export function unpack() {
  // GEO holds steps in hundredths of a degree
  if (VEC || typeof GEO === 'undefined') return;
  VEC = {};
  for (const k of ['b', 'd', 's', 'r', 'c'])
    VEC[k] = GEO[k].map((a) => {
      const q = k === 'c' ? 10 : 100,
        o = [];
      let x = 0,
        y = 0,
        x0 = 1e9,
        x1 = -1e9,
        y0 = 1e9,
        y1 = -1e9;
      for (let i = 0; i < a.length; i += 2) {
        x += a[i];
        y += a[i + 1];
        o.push([x / q, y / q]);
        x0 = Math.min(x0, x / q);
        x1 = Math.max(x1, x / q);
        y0 = Math.min(y0, y / q);
        y1 = Math.max(y1, y / q);
      }
      const m = [(x0 + x1) / 2, (y0 + y1) / 2];
      return { p: o, m, r: Math.hypot(((x1 - x0) / 2) * Math.cos(m[1] * RAD), (y1 - y0) / 2) * RAD + 0.02 };
    });
}
export function drawLand(c) {
  // borders and rivers, sharp at any zoom
  if (!VEC) return;
  const mid = unproject(cam.w / 2, cam.h / 2),
    R0 = (Math.hypot(cam.w, cam.h) / 2 / cam.k) * (cam.m > 0.5 ? 1.25 : 1.4),
    up = (a, b) => Math.max(0, Math.min(1, (cam.k - a) / (b - a)));
  for (const [k, col, a, w] of [
    ['c', '#8fd3ff', earth.ok ? 0 : 0.55, 1.2],
    ['r', '#6fbfe6', 0.5 * up(700, 1700), 1],
    ['s', '#d6e8f4', 0.2 * up(900, 2000), 1],
    ['b', '#d6e8f4', 0.16 + 0.26 * up(300, 1500), 1],
    ['d', '#d6e8f4', 0.16 + 0.3 * up(300, 1500), 1],
  ]) {
    if (a < 0.02) continue;
    c.setLineDash(k === 'd' ? [3, 4] : []);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.globalAlpha = a;
    c.beginPath();
    for (const l of VEC[k]) {
      if (mid && R0 < 1.5 && ang(mid, l.m) > R0 + l.r) continue;
      let pen = 0,
        ld = 0;
      for (const p of l.p) {
        project(p[0], p[1], 0, o1);
        if (!o1.v || (pen && split(ld))) {
          pen = 0;
          if (!o1.v) continue;
        }
        pen++ ? c.lineTo(o1.x, o1.y) : c.moveTo(o1.x, o1.y);
        ld = o1.d;
      }
    }
    c.stroke();
  }
  c.setLineDash([]);
  c.globalAlpha = 1;
}
