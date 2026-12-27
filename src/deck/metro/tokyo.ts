// The small map of Tokyo Bay: rival tower lines from the Pacific cables to the data centers, and shortwave test stations.
import cityMaps from '../../data/city-maps.json' with { type: 'json' };
import { AIR, kmBetween, LIGHT, RAD } from '../../model/geometry.ts';
import type { Point } from '../../types.ts';
import { $ } from '../../ui/dom.ts';
import {
  dataCenter,
  isPhone,
  LEFT,
  movingDot,
  outline,
  type Projection,
  RADIO,
  RIGHT,
  ruler,
  SHORTWAVE,
} from './parts.ts';

const landing: Point = [139.9754, 35.0058];
const toyosu: Point = [139.7928, 35.6485];
const inzai: Point = [140.1209, 35.791];
// Towers where the lines turn: two in the south of the Boso peninsula, one on Mount Kano, one beside it, and one next to Toyosu.
const bosoNorth: Point = [139.952, 35.1108];
const kano: Point = [139.9636, 35.2531];
const nearKano: Point = [139.936, 35.247];
const ariake: Point = [139.7996, 35.638];
const bosoSouth: Point = [139.9448, 35.082];

const LINES: { name: string; towers: Point[] }[] = [
  { name: 'McKay Brothers', towers: [landing, bosoNorth, kano, ariake, toyosu] },
  { name: 'GT Technologies', towers: [landing, bosoNorth, nearKano, ariake, toyosu] },
  { name: 'High Bar (Jump and Virtu)', towers: [landing, bosoSouth, nearKano, toyosu] },
  { name: 'NuVo (DRW)', towers: [bosoNorth, nearKano, toyosu] },
];
/** The branch to Inzai. Two firms reach it, so it has no name on the map. */
const BRANCH: Point[] = [kano, inzai];

interface Station {
  at: Point;
  name: string;
  /** Where its number stands, in pixels from the station. */
  label: [dx: number, dy: number];
}
const STATIONS: Station[] = [
  { at: [140.0196, 35.4464], name: 'IMC', label: [34, -10] },
  { at: [140.0373, 35.4235], name: 'Ermis', label: [34, 12] },
  { at: [139.9636, 35.2531], name: 'McKay Brothers', label: [34, -4] },
  { at: [139.8652, 35.2633], name: 'Tower Research', label: [-40, 0] },
  { at: [139.9556, 35.1147], name: 'Raft', label: [36, -8] },
  { at: [139.9485, 35.1103], name: 'GT Technologies', label: [-34, 14] },
  { at: [139.9369, 34.9631], name: 'High Bar (Jump and Virtu)', label: [-34, 0] },
];

const WIDTH = 620;
const HEIGHT = 700;
const PIXELS_PER_DEGREE = 730;
const SHRINK = Math.cos(35.38 * RAD);
const project: Projection = (lon, lat) => [
  WIDTH / 2 + (lon - 139.93) * SHRINK * PIXELS_PER_DEGREE,
  HEIGHT / 2 - (lat - 35.375) * PIXELS_PER_DEGREE,
];

function seaName(name: string, lon: number, lat: number): string {
  const [x, y] = project(lon, lat);
  return `<text x="${x}" y="${y}" class="sea" text-anchor="middle">${name}</text>`;
}

function drawLine(towers: Point[], shift: number, width: number): string {
  const spots = towers.map(([lon, lat]) => {
    const [x, y] = project(lon, lat);
    return [(x + shift).toFixed(1), y.toFixed(1)];
  });
  const path = `M${spots.map(([x, y]) => `${x} ${y}`).join('L')}`;
  let microseconds = 0;
  for (let i = 1; i < towers.length; i++) microseconds += (kmBetween(towers[i - 1], towers[i]) / AIR) * 1000;
  const turns = spots
    .slice(1, -1)
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.600" fill="#0a1f36" stroke="${RADIO}" stroke-width="2"/>`);
  return `<path d="${path}" fill="none" stroke="${RADIO}" stroke-width="${width}"/>${movingDot(path, microseconds, RADIO, '4.500')}${turns.join('')}`;
}

function drawStation({ at: [lon, lat], label: [dx, dy] }: Station, number: number, phone: boolean): string {
  const [x, y] = project(lon, lat);
  return `<path d="M${x} ${y}l${dx * 0.7} ${dy * 0.7}" stroke="${SHORTWAVE}" stroke-width="1.500"/><circle cx="${x}" cy="${y}" r="3" fill="${SHORTWAVE}"/><circle cx="${x + dx}" cy="${y + dy}" r="${phone ? 16 : 11}" fill="${SHORTWAVE}"/><text x="${x + dx}" y="${y + dy + (phone ? 7 : 5)}" text-anchor="middle" class="no">${number}</text>`;
}

/** Draws the map, the time that light needs across the bay, and the names of the stations. */
export function drawTokyo(): void {
  const phone = isPhone();
  const lineHeight = phone ? 24 : 17;
  const drawing = [
    `<path class="land" d="${outline(cityMaps.tky.l, project, true)}"/>`,
    seaName('Tokyo Bay', 139.76, 35.415),
    seaName('Pacific Ocean', 140.3, 34.925),
    // The lines partly share their towers. A small shift keeps them side by side.
    ...LINES.map(({ towers }, i) => drawLine(towers, (i - 1.5) * 3.2, 2.4)),
    drawLine(BRANCH, 0, 1.6),
    ...STATIONS.map((station, i) => drawStation(station, i + 1, phone)),
    dataCenter(project(...landing), 'Cable landing', 'Minamiboso', RIGHT, lineHeight),
    dataCenter(project(...toyosu), 'Toyosu', 'exchange data center', LEFT, lineHeight),
    dataCenter(project(...inzai), 'Inzai', 'data centers', RIGHT, lineHeight),
    ruler(PIXELS_PER_DEGREE, HEIGHT),
  ].join('');
  const names = LINES.map(({ name }) => name).join(', ');
  $('tky').innerHTML =
    `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="Map of Tokyo Bay with four tower lines from the Boso coast toward the exchange data center in Toyosu, and seven shortwave test stations">${drawing}</svg><ul class="key"><li><i style="background:${RADIO}"></i>Tower lines: ${names}</li><li><i class="n"></i>Shortwave test station</li></ul>`;
  $('bayus').textContent = String(Math.round((kmBetween(landing, toyosu) / LIGHT) * 1000));
  $('hfst').innerHTML = STATIONS.map(({ name }) => `<li><b>${name}</b></li>`).join('');
}
