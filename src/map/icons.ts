// Small drawings of towers, masts, server racks and satellites, for the map and for the race below it.
// They run for every frame, so they draw straight onto the canvas and keep nothing.
import { MEDIA } from '../model/routes.ts';
import type { Pen } from '../ui/canvas.ts';

/** Dark blue inside small marks on the map. */
export const DARK = '#071d33';
/** End angle of a full circle for arc() and ellipse(). A little more than 2π, so that no gap stays open. */
export const FULL_CIRCLE = 7;

/** A microwave tower with two dishes. Its foot stands at x and y. */
export function drawTower(pen: Pen, x: number, y: number, size: number): void {
  const halfWidth = size * 0.2;
  const top = y - size;
  pen.strokeStyle = MEDIA.mw.c;
  pen.lineWidth = Math.max(0.8, size / 17);
  pen.beginPath();
  pen.moveTo(x - halfWidth, y);
  pen.lineTo(x - halfWidth * 0.18, top);
  pen.moveTo(x + halfWidth, y);
  pen.lineTo(x + halfWidth * 0.18, top);
  // Three crosses of struts, narrower towards the top.
  for (let i = 0; i < 3; i++) {
    const low = i / 3;
    const high = (i + 1) / 3;
    const lowWidth = halfWidth * (1 - low * 0.82);
    const highWidth = halfWidth * (1 - high * 0.82);
    pen.moveTo(x - lowWidth, y - size * low);
    pen.lineTo(x + highWidth, y - size * high);
    pen.moveTo(x + lowWidth, y - size * low);
    pen.lineTo(x - highWidth, y - size * high);
  }
  pen.moveTo(x, top);
  pen.lineTo(x, top - size * 0.16);
  pen.stroke();
  pen.fillStyle = '#fff';
  pen.beginPath();
  pen.ellipse(x - halfWidth * 0.5, top + size * 0.1, size * 0.06, size * 0.1, 0, 0, FULL_CIRCLE);
  pen.ellipse(x + halfWidth * 0.5, top + size * 0.1, size * 0.06, size * 0.1, 0, 0, FULL_CIRCLE);
  pen.fill();
}

/** A shortwave antenna. Its foot stands at x and y. */
export function drawMast(pen: Pen, x: number, y: number, size: number): void {
  pen.strokeStyle = MEDIA.hf.c;
  pen.lineWidth = Math.max(1, size / 15);
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x, y - size);
  for (let i = 0; i < 4; i++) {
    const halfWidth = size * (0.44 - i * 0.08);
    const height = y - size * (0.42 + i * 0.17);
    pen.moveTo(x - halfWidth, height);
    pen.lineTo(x + halfWidth, height);
  }
  pen.stroke();
}

/** A cabinet with servers. Its middle stands at x and y. */
export function drawRack(pen: Pen, x: number, y: number, size: number): void {
  const width = size * 0.8;
  const left = x - width / 2;
  const top = y - size / 2;
  pen.fillStyle = DARK;
  pen.strokeStyle = '#fff';
  pen.lineWidth = Math.max(1, size / 13);
  pen.beginPath();
  pen.roundRect(left, top, width, size, size * 0.1);
  pen.fill();
  pen.stroke();
  pen.fillStyle = '#fff';
  for (let i = 0; i < 3; i++) {
    const row = top + size * (0.2 + i * 0.23);
    pen.fillRect(left + width * 0.2, row, width * 0.36, size * 0.09);
    pen.fillRect(left + width * 0.68, row, width * 0.13, size * 0.09);
  }
}

/** A satellite with two solar panels. Its middle stands at x and y. */
export function drawSatellite(pen: Pen, x: number, y: number, size: number): void {
  pen.fillStyle = MEDIA.sat.c;
  pen.fillRect(x - size * 0.16, y - size * 0.2, size * 0.32, size * 0.4);
  // The panels are a little fainter than whatever the caller has set.
  pen.globalAlpha *= 0.8;
  pen.fillRect(x - size * 0.85, y - size * 0.13, size * 0.55, size * 0.26);
  pen.fillRect(x + size * 0.3, y - size * 0.13, size * 0.55, size * 0.26);
  pen.globalAlpha /= 0.8;
}
