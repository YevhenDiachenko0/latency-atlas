// The map under the mouse, the fingers and the keys: turn it, zoom it, choose a city on it.
// The page has nothing to scroll, so every swipe and every turn of the wheel means the map, also when it starts on a panel.
import { flyTo, flyToTarget, unproject, wholeEarth } from '../../map/camera.ts';
import { cityDots, mapLabels } from '../../map/names.ts';
import { type Aim, cam } from '../../map/projection.ts';
import { RAD, wrapLongitude } from '../../model/geometry.ts';
import { effectsCanvas } from '../canvas.ts';
import { pickCity, unpick } from '../choose.ts';
import { $ } from '../dom.ts';
import { live, S } from '../state.ts';
import { isHeld } from '../still.ts';
import { closest, onClick, swipeFrom, type XY } from './event.ts';
import { hideTip, showTip } from './tip.ts';

const hero = $('hero');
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

/** Ends a flight, because the visitor moves the map. Between the globe and the flat map it can't stop. */
function takeOver(): void {
  live.flight = null;
  live.movedAt = performance.now();
  cam.m = S.view;
  S.turnedByHand = true;
}

/** Turns the Earth by a distance in pixels. */
function pan(dx: number, dy: number): void {
  if (isHeld()) return;
  takeOver();
  const turn = cam.r * cam.m;
  const east = dx * Math.cos(turn) - dy * Math.sin(turn);
  const north = dx * Math.sin(turn) + dy * Math.cos(turn);
  cam.lon = wrapLongitude(cam.lon - east / cam.k / RAD / Math.max(0.35, Math.cos(cam.lat * RAD)));
  cam.lat = inRange(cam.lat + north / cam.k / RAD);
  live.dirty = true;
}

/** One step of the buttons and keys for zoom. */
const ZOOM = 1.45;
/**
 * A route starts with the center of the globe far from the middle of the window, and with north beside the top.
 * On the way out both come back by the same share, so that the whole Earth always stands in the middle and nothing jumps.
 */
function comeBack(whole: Aim, before: number): void {
  const share = before > whole.k ? (1 - whole.k / cam.k) / (1 - whole.k / before) : 0;
  cam.ox *= share;
  cam.oy *= share;
  cam.r *= share;
  cam.cx = whole.cx + (cam.cx - whole.cx) * share;
  cam.cy = whole.cy + (cam.cy - whole.cy) * share;
}

/** At the edge of the globe a few pixels are many degrees. Holding a place there would whirl the globe around. */
const isWellSeen = ([x, y]: XY): boolean =>
  !S.view || Math.hypot(x - cam.cx + cam.ox * cam.k, y - cam.cy - cam.oy * cam.k) < cam.k * 0.85;

/** Zooms and keeps the place under the pointer where it is. */
function zoom(factor: number, pointer?: XY): void {
  if (isHeld()) return;
  takeOver();
  const whole = wholeEarth();
  const before = cam.k;
  const k = before * factor;
  if (!S.view && factor < 1 && k <= whole.k * 1.05) {
    // All the way out, the flat map moves back to the middle.
    flyTo(whole, 600);
    return;
  }
  const place = pointer && isWellSeen(pointer) && unproject(...pointer);
  // Smaller than the whole Earth it never gets.
  cam.k = Math.min(9000, Math.max(k, Math.min(before, whole.k)));
  if (S.view && factor < 1) comeBack(whole, before);
  // Each round comes closer, because turning the globe also changes the projection. Near a pole the way there can be wrong, so a small zoom never turns far.
  const most = 60 * Math.abs(Math.log(factor));
  const atMost = (degrees: number): number => Math.max(-most, Math.min(most, degrees));
  for (let round = 0; pointer && place && round < 4 && isWellSeen(pointer); round++) {
    const now = unproject(...pointer);
    if (!now) break;
    cam.lon = wrapLongitude(cam.lon + atMost(wrapLongitude(place[0] - now[0])));
    cam.lat = inRange(cam.lat + atMost(place[1] - now[1]));
  }
  live.dirty = true;
}

// ---------- mouse and fingers

/** Every pointer that is down, with its last place in the window. */
const pointers = new Map<number, XY>();
/** How far the pointers have moved since the last one went down, in pixels. A tap moves less than 6. */
let moved = 0;
/** Distance and middle of two fingers. The distance is 0 while there are no two. */
let fingers = 0;
let middle: XY = [0, 0];

/** The place of an event on the stage. */
function onStage(event: MouseEvent): XY {
  const { left, top } = stage.getBoundingClientRect();
  return [event.clientX - left, event.clientY - top];
}

function down(event: PointerEvent): void {
  pointers.set(event.pointerId, [event.clientX, event.clientY]);
  moved = 0;
  fingers = 0;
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
    if (pointers.size > 1) pinch();
    else drag(from, to);
    return;
  }
  if (isHeld()) return;
  const id = cityAt(x, y);
  effectsCanvas.style.cursor = id ? 'pointer' : 'grab';
  hover(id);
  if (id) showTip(id, x, y);
  else hideTip();
}

function release(event: PointerEvent): void {
  const wasDown = pointers.delete(event.pointerId);
  if (wasDown && moved < 6 && event.type === 'pointerup' && !isHeld()) {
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

/** These parts scroll by themselves. */
const LISTS = '#card,#picker,#xtra,#credit';
/** A sheet or the lines about the site lie over the map. */
const isCovered = (): boolean => $('stage').inert;

/** Steps of the fingers that follow each other faster than this belong to one movement, in ms. */
const PAUSE = 300;
let pageMovedAt = Number.NEGATIVE_INFINITY;
/**
 * A double tap with two fingers on a trackpad enlarges the whole page. Then the fingers and the wheel move the page,
 * or nobody could make it small again. The movement that ends this doesn't zoom the map too.
 */
function movesPage({ timeStamp }: Event): boolean {
  const isEnlarged = (visualViewport?.scale ?? 1) > 1.01;
  if (!isEnlarged && timeStamp - pageMovedAt > PAUSE) return false;
  pageMovedAt = timeStamp;
  return true;
}

/** Some browsers count the way of the wheel in lines. A line has about 16 pixels. */
const LINE = 16;
/** The wheel zooms, and two fingers that move sideways on a trackpad turn the Earth. When they spread, trackpads send Ctrl and smaller steps. */
function wheel(event: WheelEvent): void {
  if (movesPage(event)) return;
  const inList = closest(event, LISTS) !== null;
  // Two fingers that spread over a list would make the whole page larger.
  if (!inList || event.ctrlKey) event.preventDefault();
  if (inList || isCovered()) return;
  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE : 1;
  const across = event.deltaX * unit;
  const along = event.deltaY * unit;
  if (Math.abs(across) > Math.abs(along)) {
    pan(-across, 0);
    return;
  }
  const way = Math.max(-40, Math.min(40, along));
  zoom(Math.exp(-way * (event.ctrlKey ? 0.012 : 0.0055)), onStage(event));
}

/** Two fingers that spread over the lines about the site, which lie outside the map. */
function keepSize(event: Event): void {
  const isScroll = event instanceof WheelEvent && !event.ctrlKey;
  if (isCovered() && !isScroll && !movesPage(event)) event.preventDefault();
}

/** Safari on a Mac has its own events for two fingers that spread on the trackpad. */
interface GestureEvent extends MouseEvent {
  /** How far the fingers have spread since the start. It begins with 1. */
  scale: number;
}
function followGestures(): void {
  let before = 1;
  const listen = (type: string, work: (event: GestureEvent) => void): void =>
    hero.addEventListener(
      type,
      (event) => {
        if (movesPage(event)) return;
        event.preventDefault();
        if (closest(event, LISTS) || isCovered()) return;
        // On a touch screen the pointers do the same already. Only Safari sends these events, and always in this shape.
        if (!pointers.size) work(event as GestureEvent);
      },
      { passive: false },
    );
  listen('gesturestart', () => {
    before = 1;
  });
  listen('gesturechange', (event) => {
    zoom(event.scale / before, onStage(event));
    before = event.scale;
  });
}

function followSwipesOnPanels(): void {
  const waiting = new Map<number, XY>();
  /** A thumb that reaches for a button often slides a little. That's still a tap. */
  const SLIP = 24;
  let swiped = false;
  hero.addEventListener('pointerdown', (event) => {
    swiped = false;
    if (event.pointerType !== 'touch' || isCovered() || closest(event, `#stage,${LISTS}`)) return;
    waiting.set(event.pointerId, [event.clientX, event.clientY]);
  });
  hero.addEventListener('pointermove', (event) => {
    const start = waiting.get(event.pointerId);
    if (!start) return;
    const way = swipeFrom(start, event, closest(event, 'a,button') ? SLIP : undefined);
    if (!way) return;
    waiting.delete(event.pointerId);
    swiped = true;
    // Sideways on the race moves the clock.
    if (way === 'along' || !closest(event, '#jbox')) down(event);
  });
  for (const end of ['pointerup', 'pointercancel'] as const)
    hero.addEventListener(end, ({ pointerId }) => waiting.delete(pointerId));
  // After a short swipe browsers still press the button or open the link where it began. A key presses a button too, but without a count of clicks.
  hero.addEventListener(
    'click',
    (event) => {
      const isSwipe = swiped && event.detail > 0;
      swiped = false;
      if (!isSwipe) return;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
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
  effectsCanvas.addEventListener('pointerdown', (event) => {
    // The first finger of a new touch. If the browser never said that an earlier one has gone, it goes now.
    if (event.isPrimary) pointers.clear();
    down(event);
  });
  effectsCanvas.addEventListener('pointermove', move);
  effectsCanvas.addEventListener('pointerup', release);
  effectsCanvas.addEventListener('pointercancel', release);
  effectsCanvas.addEventListener('pointerleave', leave);
  hero.addEventListener('wheel', wheel, { passive: false });
  for (const type of ['wheel', 'gesturestart', 'gesturechange'])
    $('credit').addEventListener(type, keepSize, { passive: false });
  followGestures();
  followSwipesOnPanels();
  stage.addEventListener('keydown', key);
  onClick('zin', () => zoom(ZOOM));
  onClick('zout', () => zoom(1 / ZOOM));
  onClick('fit', showAll);
}
