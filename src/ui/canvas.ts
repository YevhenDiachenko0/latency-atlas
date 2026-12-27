import { $ } from './dom.ts';

export const gcv = $('gl');
export const ncv = $('net');
export const fcv = $('fx');
export const jcv = $('jbase');
export const kcv = $('jfx');
export const nx = ncv.getContext('2d');
export const fx = fcv.getContext('2d');
export const jx = jcv.getContext('2d');
export const kx = kcv.getContext('2d');
export const o1 = {};
const o2 = {};
const glows = {};
export function glow(c, x, y, r, col) {
  const g = (glows[col] ??= (() => {
    const v = document.createElement('canvas');
    v.width = v.height = 64;
    const q = v.getContext('2d'),
      d = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, col);
    d.addColorStop(0.25, col + '99');
    d.addColorStop(1, col + '00');
    q.fillStyle = d;
    q.fillRect(0, 0, 64, 64);
    return v;
  })());
  c.drawImage(g, x - r, y - r, r * 2, r * 2);
}
