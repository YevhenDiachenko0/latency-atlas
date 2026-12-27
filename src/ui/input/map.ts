// The map under the mouse, the fingers and the keys: turn it, zoom it, choose a city on it.
import { flyTo, flyToTarget, unproject, wholeEarth } from '../../map/camera.ts';
import { cityDots, mapLabels } from '../../map/names.ts';
import { cam } from '../../map/projection.ts';
import { RAD, wrapLongitude } from '../../model/geometry.ts';
import { effectsCanvas } from '../canvas.ts';
import { pickCity, unpick } from '../choose.ts';
import { $ } from '../dom.ts';
import { live, S } from '../state.ts';
import { onClick } from './event.ts';
import { hideTip, showTip } from './tip.ts';

/** A place on the screen in pixels. */
type XY = [x: number, y: number];

const stage = $('stage');

/** The city at a place on the map, or null. Its dot may be `reach` pixels away. */
function cityAt(x: number, y: number, reach = 24): string | null {
  let nearest: string | null = null;
  let distance = reach;
  for (const [id, dotX, dotY] of cityDots) {
    const d = Math.hypot(dotX - x, dotY - y);
    if (d >= distance) continue;
    distance = d;
    nearest = id;
  }
  // Right on a dot its city counts, everywhere else also the name of a city under the pointer.
  if (distance <= 9) return nearest;
  const label = mapLabels.find(({ id, b: [left, top, width, height] }) => {
    return id && x > left - 4 && x < left + width + 4 && y > top - 6 && y < top + height + 6;
  });
  return label?.id ?? nearest;
}

// ---------- camera

/** The poles stay out of the middle. */
const inRange = (lat: number): number => Math.max(-75, Math.min(80, lat));

/** Turns the Earth by a distance in pixels. */
function pan(dx: number, dy: number): void {
  live.flight = null;
  S.turnedByHand = true;
  const turn = cam.r * cam.m;
  const east = dx * Math.cos(turn) - dy * Math.sin(turn);
  const north = dx * Math.sin(turn) + dy * Math.cos(turn);
  cam.lon = wrapLongitude(cam.lon - east / cam.k / RAD / Math.max(0.35, Math.cos(cam.lat * RAD)));
  cam.lat = inRange(cam.lat + north / cam.k / RAD);
  live.dirty = true;
}

/** One step of the buttons and keys for zoom. */
const ZOOM = 1.45;
/** Zooms and keeps the place under the pointer where it is. */
function zoom(factor: number, pointer?: XY): void {
  live.flight = null;
  S.turnedByHand = true;
  const whole = wholeEarth();
  const k = cam.k * factor;
  if (factor < 1 && k <= whole.k * 1.05) {
    // All the way out, the Earth moves back to the middle.
    flyTo(S.view ? { ...whole, lon: cam.lon } : whole, 600);
    return;
  }
  const place = pointer && unproject(...pointer);
  cam.k = Math.min(9000, k);
  // Each round comes closer, because turning the globe also changes the projection.
  for (let round = 0; pointer && place && round < 4; round++) {
    const now = unproject(...pointer);
    if (!now) break;
    cam.lon = wrapLongitude(cam.lon + wrapLongitude(place[0] - now[0]));
    cam.lat = inRange(cam.lat + place[1] - now[1]);
  }
  live.dirty = true;
}

// ---------- mouse and fingers

/** Every pointer that is down, with its last place in the window. */
const pointers = new Map<number, XY>();
/** Where the last pointer went down. */
let start: XY = [0, 0];
/** How far the pointers have moved since then, in pixels. A tap moves less than 6. */
let moved = 0;
/** The pointer turns the Earth. A finger does so only after a drag to the side. */
let turning = false;
/** Distance and middle of two fingers. The distance is 0 while there are no two. */
let fingers = 0;
let middle: XY = [0, 0];

/** The place of an event on the stage. */
function onStage(event: MouseEvent): XY {
  const { left, top } = stage.getBoundingClientRect();
  return [event.clientX - left, event.clientY - top];
}

function down(event: PointerEvent): void {
  start = [event.clientX, event.clientY];
  pointers.set(event.pointerId, start);
  moved = 0;
  fingers = 0;
  turning = event.pointerType !== 'touch';
  effectsCanvas.setPointerCapture(event.pointerId);
}

/** Two fingers turn and zoom at once. */
function pinch(): void {
  const [[x1, y1], [x2, y2]] = [...pointers.values()];
  const distance = Math.hypot(x1 - x2, y1 - y2);
  const between: XY = [(x1 + x2) / 2, (y1 + y2) / 2];
  if (fingers) {
    const { left, top } = stage.getBoundingClientRect();
    pan(between[0] - middle[0], between[1] - middle[1]);
    zoom(distance / fingers, [between[0] - left, between[1] - top]);
  }
  fingers = distance;
  middle = between;
  // This can't end as a tap.
  moved = 99;
}

function drag(from: XY, to: XY): void {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  moved += Math.abs(dx) + Math.abs(dy);
  if (!turning) {
    // One finger up or down scrolls the page, so only a drag to the side turns the Earth.
    const aside = Math.abs(to[0] - start[0]);
    if (aside < 8 || aside < Math.abs(to[1] - start[1])) return;
    turning = true;
  }
  if (moved <= 5) return;
  pan(dx, dy);
  hideTip();
}

function hover(id: string | null): void {
  if (id === S.hover) return;
  S.hover = id;
  live.dirty = true;
}

function move(event: PointerEvent): void {
  const [x, y] = onStage(event);
  S.pointer = [x, y];
  const from = pointers.get(event.pointerId);
  if (from) {
    const to: XY = [event.clientX, event.clientY];
    pointers.set(event.pointerId, to);
    if (pointers.size === 2) pinch();
    else drag(from, to);
    return;
  }
  const id = cityAt(x, y);
  effectsCanvas.style.cursor = id ? 'pointer' : 'grab';
  hover(id);
  if (id) showTip(id, x, y);
  else hideTip();
}

function release(event: PointerEvent): void {
  const wasDown = pointers.delete(event.pointerId);
  if (wasDown && moved < 6 && event.type === 'pointerup') {
    const [x, y] = onStage(event);
    // A finger is less exact than a mouse.
    const id = cityAt(x, y, event.pointerType === 'touch' ? 34 : 24);
    if (id) pickCity(id);
    else unpick();
  }
  if (pointers.size < 2) fingers = 0;
}

function leave(): void {
  hover(null);
  S.pointer = null;
  hideTip();
}

/** The wheel alone scrolls the page. With Ctrl or Cmd it zooms, and a trackpad sends Ctrl when two fingers spread. */
function wheel(event: WheelEvent): void {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  const way = Math.max(-40, Math.min(40, event.deltaY));
  zoom(Math.exp(-way * (event.ctrlKey ? 0.012 : 0.0055)), onStage(event));
}

// ---------- keys

const ARROWS: Partial<Record<string, XY>> = {
  ArrowLeft: [60, 0],
  ArrowRight: [-60, 0],
  ArrowUp: [0, 60],
  ArrowDown: [0, -60],
};
const showAll = (): void => flyToTarget(900);

function key(event: KeyboardEvent): void {
  const arrow = ARROWS[event.key];
  if (arrow) {
    event.preventDefault();
    pan(...arrow);
  } else if (event.key === '+' || event.key === '=') zoom(ZOOM);
  else if (event.key === '-') zoom(1 / ZOOM);
  else if (event.key === '0') showAll();
}

export function mapInput(): void {
  effectsCanvas.addEventListener('pointerdown', down);
  effectsCanvas.addEventListener('pointermove', move);
  effectsCanvas.addEventListener('pointerup', release);
  effectsCanvas.addEventListener('pointercancel', release);
  effectsCanvas.addEventListener('pointerleave', leave);
  // Two fingers zoom the map and not the page.
  const keepPage = (event: TouchEvent): void => {
    if (event.touches.length > 1) event.preventDefault();
  };
  effectsCanvas.addEventListener('touchmove', keepPage, { passive: false });
  stage.addEventListener('wheel', wheel, { passive: false });
  stage.addEventListener('keydown', key);
  onClick('zin', () => zoom(ZOOM));
  onClick('zout', () => zoom(1 / ZOOM));
  onClick('fit', showAll);
}
