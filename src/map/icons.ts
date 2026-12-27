import { MED } from '../model/routes.ts';

// ---------- small drawings, reused on the map and in the cross-sections
export function tower(c, x, y, s, col = '#ff5c8a') {
  // y is the foot
  c.strokeStyle = col;
  c.lineWidth = Math.max(0.8, s / 17);
  c.beginPath();
  const w = s * 0.2,
    t = y - s;
  c.moveTo(x - w, y);
  c.lineTo(x - w * 0.18, t);
  c.moveTo(x + w, y);
  c.lineTo(x + w * 0.18, t);
  for (let i = 0; i < 3; i++) {
    const p = i / 3,
      q = (i + 1) / 3,
      a = w * (1 - p * 0.82),
      b = w * (1 - q * 0.82);
    c.moveTo(x - a, y - s * p);
    c.lineTo(x + b, y - s * q);
    c.moveTo(x + a, y - s * p);
    c.lineTo(x - b, y - s * q);
  }
  c.moveTo(x, t);
  c.lineTo(x, t - s * 0.16);
  c.stroke();
  c.fillStyle = '#fff';
  c.beginPath();
  c.ellipse(x - w * 0.5, t + s * 0.1, s * 0.06, s * 0.1, 0, 0, 7);
  c.ellipse(x + w * 0.5, t + s * 0.1, s * 0.06, s * 0.1, 0, 0, 7);
  c.fill();
}
export function mast(c, x, y, s) {
  c.strokeStyle = '#ffb877';
  c.lineWidth = Math.max(1, s / 15);
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - s);
  for (let i = 0; i < 4; i++) {
    const w = s * (0.44 - i * 0.08),
      h = y - s * (0.42 + i * 0.17);
    c.moveTo(x - w, h);
    c.lineTo(x + w, h);
  }
  c.stroke();
}
export function rack(c, x, y, s, col = '#fff') {
  // centred server cabinet
  const w = s * 0.8,
    l = x - w / 2,
    t = y - s / 2;
  c.fillStyle = '#071d33';
  c.strokeStyle = col;
  c.lineWidth = Math.max(1, s / 13);
  c.beginPath();
  c.roundRect(l, t, w, s, s * 0.1);
  c.fill();
  c.stroke();
  c.fillStyle = col;
  for (let i = 0; i < 3; i++) {
    const h = t + s * (0.2 + i * 0.23);
    c.fillRect(l + w * 0.2, h, w * 0.36, s * 0.09);
    c.fillRect(l + w * 0.68, h, w * 0.13, s * 0.09);
  }
}
export function sat(c, x, y, s) {
  c.fillStyle = MED.sat.c;
  c.fillRect(x - s * 0.16, y - s * 0.2, s * 0.32, s * 0.4);
  c.globalAlpha *= 0.8;
  c.fillRect(x - s * 0.85, y - s * 0.13, s * 0.55, s * 0.26);
  c.fillRect(x + s * 0.3, y - s * 0.13, s * 0.55, s * 0.26);
  c.globalAlpha /= 0.8;
}
