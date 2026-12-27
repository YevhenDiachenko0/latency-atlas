// The race on the map works like a slider: drag along it to move the clock, point at a lane to see its line on the map.
import { $ } from '../dom.ts';
import { sayTime, stopClockAt } from '../playback.ts';
import type { Lane, Race } from '../race/layout.ts';
import { currentRace } from '../race.ts';
import { live, S } from '../state.ts';
import { swipeFrom, type XY } from './event.ts';

const box = $('jbox');

function laneAt(race: Race, event: PointerEvent): Lane {
  const y = event.clientY - box.getBoundingClientRect().top;
  return race.lanes.find((lane) => y < lane.y + lane.h) ?? race.lanes[race.lanes.length - 1];
}

/** Brings one line on the map forward. */
function lookAt(lane: string | null): void {
  const look = S.mode === 'trade' && !S.pick ? lane : null;
  if (look === S.lane) return;
  S.lane = look;
  live.dirty = true;
}

/** Moves the clock to the place of the pointer. */
function moveTo(race: Race, event: PointerEvent): void {
  const lane = laneAt(race, event);
  const x = event.clientX - box.getBoundingClientRect().left;
  const share = Math.max(0, Math.min(1, (x - race.left) / (race.right - race.left)));
  lookAt(lane.k);
  stopClockAt(share * (race.deep || !race.even || !lane.r ? race.longest : lane.r.ms));
}

/** Percent of the whole time for each key. */
const STEPS: Partial<Record<string, number>> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
  PageUp: 10,
  PageDown: -10,
};
function key(event: KeyboardEvent): void {
  const { T } = live.R;
  const step = STEPS[event.key];
  if (step) stopClockAt(Math.min(S.t, T) + (step * T) / 100);
  else if (event.key === 'Home') stopClockAt(0);
  else if (event.key === 'End') stopClockAt(T);
  else return;
  event.preventDefault();
}

export function sliderInput(): void {
  box.tabIndex = 0;
  box.setAttribute('role', 'slider');
  box.setAttribute('aria-label', 'Time since the message was sent');
  box.setAttribute('aria-valuemin', '0');
  box.setAttribute('aria-valuemax', '100');

  /** Where the pointer went down, or null while it's up. */
  let start: XY | null = null;
  let dragging = false;
  const stop = (): void => {
    start = null;
    dragging = false;
  };
  box.addEventListener('pointerdown', (event) => {
    const race = currentRace;
    if (!race || S.pick || event.button) return;
    start = [event.clientX, event.clientY];
    box.setPointerCapture(event.pointerId);
    // A finger that moves up or down means the map. It moves the clock only once it drags to the side.
    if (event.pointerType === 'touch') return;
    dragging = true;
    moveTo(race, event);
  });
  box.addEventListener('pointermove', (event) => {
    const race = currentRace;
    if (!race) return;
    if (start && swipeFrom(start, event) === 'across') dragging = true;
    if (dragging) moveTo(race, event);
    else if (event.pointerType === 'mouse') lookAt(laneAt(race, event).k);
  });
  box.addEventListener('pointerup', (event) => {
    const race = currentRace;
    if (race && start && !dragging) moveTo(race, event);
    stop();
    if (event.pointerType === 'touch') lookAt(null);
  });
  // The last one comes when a swipe goes over to the map.
  for (const end of ['pointercancel', 'lostpointercapture'])
    box.addEventListener(end, () => {
      stop();
      lookAt(null);
    });
  box.addEventListener('pointerleave', () => {
    if (!dragging) lookAt(null);
  });
  box.addEventListener('focus', sayTime);
  box.addEventListener('keydown', key);
}
