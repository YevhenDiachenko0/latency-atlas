// The five canvases of the map page: Earth, network and effects on the map, and two layers of the race below it.
import { FULL_CIRCLE } from '../map/icons.ts';
import { spot } from '../map/projection.ts';
import { $, type Pen, penOf } from './dom.ts';

export const earthCanvas = $('gl', HTMLCanvasElement);
export const networkCanvas = $('net', HTMLCanvasElement);
export const effectsCanvas = $('fx', HTMLCanvasElement);
export const raceCanvas = $('jbase', HTMLCanvasElement);
export const raceMessagesCanvas = $('jfx', HTMLCanvasElement);

export type { Pen };
export const networkPen = penOf(networkCanvas);
export const effectsPen = penOf(effectsCanvas);
export const racePen = penOf(raceCanvas);
export const raceMessagesPen = penOf(raceMessagesCanvas);

/** One spot for all short calculations, so that drawing makes no new objects. Read it before the next call of project(). */
export const sharedSpot = spot();

const glows = new Map<string, HTMLCanvasElement>();
function makeGlow(color: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const pen = penOf(canvas);
  const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, color);
  light.addColorStop(0.25, `${color}99`);
  light.addColorStop(1, `${color}00`);
  pen.fillStyle = light;
  pen.fillRect(0, 0, 64, 64);
  return canvas;
}
/** A soft ball of light. The color must have the form #rrggbb. */
export function glow(pen: Pen, x: number, y: number, radius: number, color: string): void {
  let picture = glows.get(color);
  if (!picture) {
    picture = makeGlow(color);
    glows.set(color, picture);
  }
  pen.drawImage(picture, x - radius, y - radius, radius * 2, radius * 2);
}

export function strokeLine(pen: Pen, x0: number, y0: number, x1: number, y1: number): void {
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
}
export function strokeCircle(pen: Pen, x: number, y: number, radius: number): void {
  pen.beginPath();
  pen.arc(x, y, radius, 0, FULL_CIRCLE);
  pen.stroke();
}
export function fillCircle(pen: Pen, x: number, y: number, radius: number): void {
  pen.beginPath();
  pen.arc(x, y, radius, 0, FULL_CIRCLE);
  pen.fill();
}
/** Text with a dark edge, readable on every background. */
export function edgedText(pen: Pen, text: string, x: number, y: number, color: string): void {
  pen.lineWidth = 4;
  pen.strokeStyle = 'rgba(5,22,40,.82)';
  pen.strokeText(text, x, y);
  pen.fillStyle = color;
  pen.fillText(text, x, y);
}
