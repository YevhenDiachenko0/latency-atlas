// The race under the map works like a slider: drag along it to move the clock, point at a lane to see its line on the map.
import { fmt } from '../../text/format.ts';
import { $ } from '../dom.ts';
import { stopClockAt } from '../playback.ts';
import { J } from '../race.ts';
import { live, S } from '../state.ts';

/** What the slider needs to know about a lane: its kind, its route, its top and its height. */
interface Lane {
  k: string;
  r: { ms: number } | null;
  y: number;
  h: number;
}
/** The race as it is drawn now. */
interface Plan {
  /** Width of the drawing, and the left and right end of the lanes. */
  w: number;
  L: number;
  end: number;
  lanes: Lane[];
  /** Longest time. */
  T: number;
  /** The side view: all lanes share one scale of time. */
  deep: boolean;
  /** All lanes are equally long, whatever their time. */
  even: boolean;
}
/** The drawing of the race, or null in the mode radio, which has none. */
export const racePlan = (): Plan | null => J;

const box = $('jbox');

function laneAt(plan: Plan, event: PointerEvent): Lane {
  const y = event.clientY - box.getBoundingClientRect().top;
  return plan.lanes.find((lane) => y < lane.y + lane.h) ?? plan.lanes[plan.lanes.length - 1];
}

/** Brings one line on the map forward. */
function lookAt(lane: string | null): void {
  const look = S.mode === 'trade' && !S.pick ? lane : null;
  if (look === S.look) return;
  S.look = look;
  live.dirty = true;
}

/** Tells screen readers the time. */
function sayTime(): void {
  const { T } = live.R;
  box.setAttribute('aria-valuenow', String(Math.round(Math.min(1, S.t / T) * 100)));
  box.setAttribute('aria-valuetext', fmt(Math.min(S.t, T)));
}
function moveClock(t: number): void {
  stopClockAt(t);
  sayTime();
}
/** Moves the clock to the place of the pointer. */
function moveTo(plan: Plan, event: PointerEvent): void {
  const lane = laneAt(plan, event);
  const x = event.clientX - box.getBoundingClientRect().left;
  const share = Math.max(0, Math.min(1, (x - plan.L) / (plan.end - plan.L)));
  lookAt(lane.k);
  moveClock(share * (plan.deep || !plan.even || !lane.r ? plan.T : lane.r.ms));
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
  const step = STEPS[event.key];
  if (!step) return;
  event.preventDefault();
  const { T } = live.R;
  moveClock(Math.min(S.t, T) + (step * T) / 100);
}

export function sliderInput(): void {
  box.tabIndex = 0;
  box.setAttribute('role', 'slider');
  box.setAttribute('aria-label', 'Time since the message was sent');
  box.setAttribute('aria-valuemin', '0');
  box.setAttribute('aria-valuemax', '100');

  /** Where the pointer went down, or null while it's up. */
  let start: number | null = null;
  let dragging = false;
  const stop = (): void => {
    start = null;
    dragging = false;
  };
  box.addEventListener('pointerdown', (event) => {
    const plan = racePlan();
    if (!plan || S.pick || event.button) return;
    start = event.clientX;
    box.setPointerCapture(event.pointerId);
    // A finger may be about to scroll the page. It moves the clock only once it drags to the side.
    if (event.pointerType === 'touch') return;
    dragging = true;
    moveTo(plan, event);
  });
  box.addEventListener('pointermove', (event) => {
    const plan = racePlan();
    if (!plan) return;
    if (start !== null && Math.abs(event.clientX - start) > 6) dragging = true;
    if (dragging) moveTo(plan, event);
    else if (event.pointerType === 'mouse') lookAt(laneAt(plan, event).k);
  });
  box.addEventListener('pointerup', (event) => {
    const plan = racePlan();
    if (plan && start !== null && !dragging) moveTo(plan, event);
    stop();
    if (event.pointerType === 'touch') lookAt(null);
  });
  box.addEventListener('pointercancel', () => {
    stop();
    lookAt(null);
  });
  box.addEventListener('pointerleave', () => {
    if (!dragging) lookAt(null);
  });
  box.addEventListener('focus', sayTime);
  box.addEventListener('keydown', key);
}
