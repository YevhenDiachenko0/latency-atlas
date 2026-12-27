// The small maps of short links between nearby data centers.
import { drawTokyo } from './metro/tokyo.ts';
import { drawTriangles } from './metro/triangles.ts';

function draw(): void {
  drawTriangles();
  drawTokyo();
}

/** Draws the maps, and again when the window gets as narrow as a phone or a tablet, because each has its own shape of them. */
export function startMetro(): void {
  draw();
  for (const width of [560, 960]) {
    matchMedia(`(max-width:${width}px)`).addEventListener('change', draw);
  }
}
