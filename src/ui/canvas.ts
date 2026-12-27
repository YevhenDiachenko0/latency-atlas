// The five canvases of the page: Earth, network and effects on the map, and two layers of the race below it.
import { spot } from '../map/projection.ts';
import { $ } from './dom.ts';

export const gcv = $('gl', HTMLCanvasElement);
export const ncv = $('net', HTMLCanvasElement);
export const fcv = $('fx', HTMLCanvasElement);
export const jcv = $('jbase', HTMLCanvasElement);
export const kcv = $('jfx', HTMLCanvasElement);

export type Pen = CanvasRenderingContext2D;
export function penOf(canvas: HTMLCanvasElement): Pen {
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw on a canvas');
  return pen;
}
export const nx = penOf(ncv);
export const fx = penOf(fcv);
export const jx = penOf(jcv);
export const kx = penOf(kcv);

/** One spot for all short calculations, so that drawing makes no new objects. Read it before the next call of project(). */
export const o1 = spot();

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
