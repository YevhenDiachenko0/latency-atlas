// Two small maps: the three data centers around New York and the three around London, with radio and cable between them.
import cityMaps from '../../data/city-maps.json' with { type: 'json' };
import { RAD } from '../../model/geometry.ts';
import { $ } from '../../ui/dom.ts';
import {
  BELOW,
  CABLE,
  dataCenter,
  isPhone,
  type Label,
  LEFT,
  movingDot,
  outline,
  type Projection,
  RADIO,
  RIGHT,
  ruler,
} from './parts.ts';

interface Site {
  lat: number;
  lon: number;
  name: string;
  exchange: string;
  label: Label;
}
interface ShortLink {
  from: Site;
  to: Site;
  /** One-way times in microseconds. Missing if nobody publishes one. */
  radio?: number;
  cable?: number;
  /** What to write instead of the number of `radio`. */
  radioText?: string;
  /** On which side of the straight line the cable and the times stand. */
  side: 1 | -1;
}
interface Triangle {
  id: 'nj' | 'ldn';
  name: string;
  radioName: string;
  sites: Site[];
  links: ShortLink[];
}

const mahwah: Site = { lat: 41.0803, lon: -74.1547, name: 'Mahwah', exchange: 'NYSE', label: RIGHT };
const secaucus: Site = { lat: 40.7776, lon: -74.0709, name: 'Secaucus', exchange: 'Cboe and others', label: RIGHT };
const carteret: Site = { lat: 40.584, lon: -74.242, name: 'Carteret', exchange: 'Nasdaq', label: LEFT };
const slough: Site = { lat: 51.5232, lon: -0.6292, name: 'Slough', exchange: 'Cboe Europe', label: BELOW };
const docklands: Site = {
  lat: 51.5116,
  lon: -0.0021,
  name: 'Docklands',
  exchange: 'London Stock Exchange',
  label: BELOW,
};
const basildon: Site = { lat: 51.576, lon: 0.4886, name: 'Basildon', exchange: 'ICE Futures', label: BELOW };

const NEW_JERSEY: Triangle = {
  id: 'nj',
  name: 'New Jersey',
  radioName: 'Radio or laser',
  sites: [mahwah, secaucus, carteret],
  links: [
    { from: mahwah, to: secaucus, radio: 117, cable: 187, side: 1 },
    { from: secaucus, to: carteret, radio: 87, cable: 149.5, side: 1 },
    { from: mahwah, to: carteret, radio: 192, cable: 320, side: -1, radioText: 'about 190' },
  ],
};
const LONDON: Triangle = {
  id: 'ldn',
  name: 'London',
  radioName: 'Radio',
  sites: [slough, docklands, basildon],
  links: [
    { from: slough, to: docklands, radio: 163, cable: 251, side: -1 },
    { from: slough, to: basildon, radio: 271, side: 1 },
    { from: docklands, to: basildon, cable: 253, side: -1 },
  ],
};

interface Sheet {
  width: number;
  height: number;
  pixelsPerDegree: number;
  project: Projection;
}

/** The London sites lie side by side, so their map fills the width. Those in New Jersey lie one above the other and fill the height. */
function sheetOf({ id, sites }: Triangle): Sheet {
  const phone = isPhone();
  const flat = id === 'ldn';
  const width = phone ? 380 : 620;
  let height = 470;
  if (phone) height = flat ? 300 : 440;
  else if (flat && innerWidth <= 960) height = 340;

  const meanLat = sites.reduce((sum, site) => sum + site.lat, 0) / sites.length;
  const shrink = Math.cos(meanLat * RAD);
  const xs = sites.map((site) => site.lon * shrink);
  const ys = sites.map((site) => site.lat);
  const west = Math.min(...xs);
  const east = Math.max(...xs);
  const south = Math.min(...ys);
  const north = Math.max(...ys);
  const pixelsPerDegree = flat ? (width - 130) / (east - west) : (height - 130) / (north - south);
  // London keeps some room at the bottom for the names below the sites.
  let lift = 0;
  if (flat) lift = phone ? 26 : 50;
  return {
    width,
    height,
    pixelsPerDegree,
    project: (lon, lat) => [
      width / 2 + (lon * shrink - (east + west) / 2) * pixelsPerDegree,
      height / 2 - (lat - (north + south) / 2) * pixelsPerDegree - lift,
    ],
  };
}

/** Radio runs straight, the cable in a bow beside it. The times stand outside the bow. */
function drawLink(link: ShortLink, { project }: Sheet, lowerLabel: number): string {
  const { from, to, radio, cable, side } = link;
  const [x0, y0] = project(from.lon, from.lat);
  const [x1, y1] = project(to.lon, to.lat);
  const length = Math.hypot(x1 - x0, y1 - y0);
  // One pixel across the line, to the side where the bow is.
  const acrossX = ((y1 - y0) / length) * side;
  const acrossY = (-(x1 - x0) / length) * side;
  const middleX = (x0 + x1) / 2;
  const middleY = (y0 + y1) / 2;
  const bow = cable ? Math.min(46, 16 + length * 0.16) : 0;

  let drawing = '';
  if (cable) {
    const path = `M${x0},${y0} Q${middleX + acrossX * bow * 2} ${middleY + acrossY * bow * 2} ${x1},${y1}`;
    drawing += `<path d="${path}" class="f"/>${movingDot(path, cable, CABLE, '5.500')}`;
  }
  if (radio) {
    const path = `M${x0},${y0} L${x1},${y1}`;
    drawing += `<path d="${path}" class="m"/>${movingDot(path, radio, RADIO, '5.500')}`;
  }

  const x = middleX + acrossX * (bow + 9);
  const y = middleY + acrossY * (bow + 9);
  let anchor = 'middle';
  if (Math.abs(acrossX) >= 0.5) anchor = acrossX > 0 ? 'start' : 'end';
  let shift = -4;
  if (acrossY < -0.5) shift = radio && cable ? -20 : 0;
  else if (acrossY > 0.5) shift = lowerLabel;
  const cableTime = cable ? `<tspan class="tf">${cable} µs</tspan>` : '';
  const radioTime = radio
    ? `<tspan x="${x}" dy="${cable ? 20 : 0}" class="tm">${link.radioText ?? radio} µs</tspan>`
    : '';
  return `${drawing}<text x="${x}" y="${y + shift}" text-anchor="${anchor}">${cableTime}${radioTime}</text>`;
}

function inWords({ from, to, radio, cable, radioText }: ShortLink): string {
  const times: string[] = [];
  if (radio) times.push(`${radioText ?? radio} microseconds by radio`);
  if (cable) times.push(`${cable} microseconds by cable`);
  return `${from.name} to ${to.name}, ${times.join(', ')}`;
}

function drawTriangle(triangle: Triangle): void {
  const { id, name, radioName, sites, links } = triangle;
  const sheet = sheetOf(triangle);
  const { width, height, pixelsPerDegree, project } = sheet;
  const { l: coast, r: rivers } = cityMaps[id];
  // On a phone the names of the London sites need the room right below the line.
  const lowerLabel = isPhone() && id === 'ldn' ? 45 : 14;
  const drawing = [
    `<path class="land" d="${outline(coast, project, true)}"/>`,
    `<path class="riv" d="${outline(rivers, project, false)}"/>`,
    ...links.map((link) => drawLink(link, sheet, lowerLabel)),
    ...sites.map((site) => dataCenter(project(site.lon, site.lat), site.name, site.exchange, site.label)),
    ruler(pixelsPerDegree, height),
  ].join('');
  $(`metro-${id}`).innerHTML =
    `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${name}: ${links.map(inWords).join('. ')}">${drawing}</svg><ul class="key"><li><i style="background:${RADIO}"></i>${radioName}</li><li><i style="background:${CABLE}"></i>Cable</li></ul>`;
}

/** Draws both maps. */
export function drawTriangles(): void {
  drawTriangle(NEW_JERSEY);
  drawTriangle(LONDON);
}
