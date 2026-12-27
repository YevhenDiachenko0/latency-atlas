// The small maps of short links between nearby data centers.
import { drawTokyo } from './metro/tokyo.ts';
import { drawTriangles } from './metro/triangles.ts';

function draw(): void {
  drawTriangles();
  drawTokyo();
}

/** Draws the maps, and again when the window becomes as narrow as a phone, because their texts then stand elsewhere. */
export function startMetro(): void {
  draw();
  matchMedia('(max-width:560px)').addEventListener('change', draw);
}
