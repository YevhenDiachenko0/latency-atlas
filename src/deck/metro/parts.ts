// Pieces that the small maps of short links share: lines from Natural Earth, data centers, moving dots and a ruler.
import { MEDIA } from '../../model/routes.ts';
import type { Steps } from '../../types.ts';
import { calm } from '../../ui/dom.ts';

export const RADIO = MEDIA.mw.c;
export const CABLE = MEDIA.fib.c;
export const SHORTWAVE = MEDIA.hf.c;

/** From longitude and latitude to a place on the map in pixels. */
export type Projection = (lon: number, lat: number) => [x: number, y: number];

/** On a phone the drawings are smaller, but their texts are not. */
export const isPhone = (): boolean => innerWidth <= 560;

/** Lines from city-maps.json as one SVG path. They hold steps in thousandths of a degree. */
export function outline(lines: Steps[], project: Projection, closed: boolean): string {
  const paths = lines.map((steps) => {
    let lon = 0;
    let lat = 0;
    let path = '';
    for (let i = 0; i < steps.length; i += 2) {
      lon += steps[i];
      lat += steps[i + 1];
      const [x, y] = project(lon / 1000, lat / 1000);
      path += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return closed ? `${path}Z` : path;
  });
  return paths.join('');
}

/** One microsecond is shown as this many milliseconds, so all dots keep their true relative speed. */
const SLOW_MOTION = 16;
/** A dot that runs along a path again and again. With reduced motion there is none. */
export function movingDot(path: string, microseconds: number, color: string, radius: string): string {
  if (calm) return '';
  const duration = Math.round(microseconds * SLOW_MOTION);
  return `<circle r="${radius}" fill="#fff" stroke="${color}" stroke-width="2.500"><animateMotion dur="${duration}ms" repeatCount="indefinite" path="${path}"/></circle>`;
}

/** Where the name of a data center stands: beside its box or below it. */
export interface Label {
  dx: number;
  dy: number;
  anchor: 'start' | 'middle' | 'end';
}
export const RIGHT: Label = { dx: 17, dy: 0, anchor: 'start' };
export const LEFT: Label = { dx: -17, dy: 0, anchor: 'end' };
export const BELOW: Label = { dx: 0, dy: 34, anchor: 'middle' };

/** A data center as a small rack with its name and a second line of text. */
export function dataCenter(
  [x, y]: [number, number],
  name: string,
  about: string,
  label: Label,
  lineHeight = 17,
): string {
  const left = x + label.dx;
  const rack = `<rect x="${x - 8}" y="${y - 10}" width="16" height="20" rx="3" class="r"/><path d="M${x - 4} ${y - 4}h5M${x - 4} ${y}h5M${x - 4} ${y + 4}h5" class="r2"/>`;
  return `${rack}<text x="${left}" y="${y + label.dy}" text-anchor="${label.anchor}"><tspan class="tb">${name}</tspan><tspan x="${left}" dy="${lineHeight}" class="ts">${about}</tspan></text>`;
}

const KM_PER_DEGREE = 111.2;
/** Distance and time on one bar. */
export function ruler(pixelsPerDegree: number, height: number): string {
  const width = (10 * pixelsPerDegree) / KM_PER_DEGREE;
  return `<path d="M22 ${height - 26}v7h${width.toFixed(1)}v-7" fill="none" stroke="#fff" stroke-width="1.5"/><text x="${(32 + width).toFixed(1)}" y="${height - 18}" class="ts">10 km, light needs 33 µs</text>`;
}
