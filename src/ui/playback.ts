// The clock that everything moving on the map follows. It counts milliseconds, but runs far slower than real time.
import { HANDOVER_MS, moveSky } from '../map/effects.ts';
import { formatTime, iconSvg } from '../text/format.ts';
import { $, calm } from './dom.ts';
import { wake } from './frames.ts';
import { type Handover, live, S, type TradeResult } from './state.ts';
import { isHeld } from './still.ts';

const SPEEDS: [pace: number, name: string][] = [
  [1, 'normal'],
  [2, 'fast'],
  [0.4, 'slow'],
];
const speedNow = (): number => SPEEDS.findIndex(([pace]) => pace === S.pace);

/** Real time in ms from the start of the message to the end of the clock. */
const runTime = (): number => (S.mode === 'trade' ? 6200 : 9500) / S.pace;
/** How far the clock runs in this real time, both in ms. */
const clockIn = (ms: number): number => (ms / runTime()) * live.R.T;
/** The clock runs on for a tenth of its time, so that the end stays on the screen for a moment. */
const pastEnd = (): number => live.R.T * 1.1;
/** Wait in ms before the message starts again. The news waits longer, because all cities are lit then. */
const PAUSE = 700;
const PAUSE_OF_NEWS = 2400;
/** The clock almost stands still for this long when the radio message arrives, in ms. */
const FREEZE = 1500;

/** The change of satellites between two messages, while it runs. */
export const handover = (): Handover | null => (live.R.mode === 'trade' ? live.R.hand : null);
/** Ends that change, because the clock shows a message again. */
function endHandover(): void {
  if (live.R.mode === 'trade') live.R.hand = null;
}

/** Tells screen readers the time on the slider. While the clock runs, they would get no rest, so it says only where it starts and stops. */
export function sayTime(): void {
  const { T } = live.R;
  if (!T) return;
  const t = Math.min(S.t, T);
  $('jbox').setAttribute('aria-valuenow', String(Math.round((t / T) * 100)));
  $('jbox').setAttribute('aria-valuetext', formatTime(t));
}

/** Back to the start, or to the end if the visitor wants no motion. */
export function restartClock(): void {
  S.t = calm ? 1e9 : 0;
  live.hold = 0;
  sayTime();
}
/** Keeps the time after a change of the routes. */
export function keepClock(): void {
  S.t = Math.min(S.t, live.R.T);
}

/** Stops the clock at a time that the visitor has chosen. */
export function stopClockAt(t: number): void {
  S.t = Math.max(0, Math.min(live.R.T, t));
  S.slowLeft = 0;
  S.arrivedAt = 0;
  live.hold = 0;
  endHandover();
  wake();
  sayTime();
  if (!S.play) return;
  S.play = false;
  showPlayButtons();
}

export function togglePlay(): void {
  S.play = !S.play;
  if (S.play && S.t >= live.R.T && !handover()) S.t = 0;
  wake();
  sayTime();
  showPlayButtons();
}

export function nextSpeed(): void {
  const [pace] = SPEEDS[(speedNow() + 1) % SPEEDS.length];
  S.pace = pace;
  showPlayButtons();
}

export function showPlayButtons(): void {
  $('play').innerHTML = iconSvg(S.play ? 'pause' : 'play');
  $('play').setAttribute('aria-label', S.play ? 'Pause' : 'Play');
  $('pace').textContent = `Speed: ${SPEEDS[speedNow()][1]}`;
  showSlowness();
}

/** Says how many times slower than real time the clock runs. */
export function showSlowness(): void {
  if (!live.R.T || S.mode === 'radio') return;
  if (handover()) {
    $('slow').textContent = 'between messages';
    return;
  }
  const factor = runTime() / live.R.T;
  // Two digits are enough.
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(factor)) - 1);
  const rounded = Math.round(factor / unit) * unit;
  $('slow').textContent = `${rounded.toLocaleString('en-GB')} times slower than real time`;
}

/** Notices the arrival of the fastest message. If a slower cable is still on its way, the clock almost stops for a moment. */
function noticeArrival(R: TradeResult, step: number, now: number): void {
  if (!S.actual || S.t >= R.best.ms || S.t + step < R.best.ms) return;
  S.arrivedAt = now;
  if (R.cable && R.cable !== R.best) S.slowLeft = FREEZE;
}

/** Moves the clock on by one frame. `now` is the time of the frame and `dt` the time since the last one, in ms. */
export function runClock(now: number, dt: number): void {
  if (!S.play || S.pick || isHeld()) return;
  // The message waits until the camera is more than half way there.
  if (live.flight && live.flight.t < 0.55 && S.t === 0) return;
  const { R } = live;
  if (S.t < pastEnd()) {
    let step = clockIn(dt);
    if (R.mode === 'trade') noticeArrival(R, step, now);
    if (S.slowLeft > 0) {
      S.slowLeft -= dt;
      step *= 0.05;
    }
    S.t += step;
  } else {
    // After the news the globe first comes home around the Earth.
    if (R.mode !== 'shock' || !live.flight) live.hold += dt;
    const satellites = R.mode === 'trade' && R.live && !calm;
    const pause = R.mode === 'shock' ? PAUSE_OF_NEWS : PAUSE;
    if (live.hold > (satellites ? HANDOVER_MS : pause)) {
      S.t = 0;
      S.arrivedAt = 0;
      live.hold = 0;
      endHandover();
    }
  }
  moveSky();
}

function clockText(): string {
  const change = handover();
  if (change) return `+${change.sec} s`;
  const { T } = live.R;
  const t = Math.min(S.t, T);
  if (T < 1) return `${Math.round(t * 1000)} µs`;
  // The tiny addition keeps a time such as 1.005 from being rounded down.
  return `${(t + 1e-7).toFixed(T < 9.995 ? 2 : 1)} ms`;
}
const clock = $('clock');
export function showClock(): void {
  const text = clockText();
  // The browser lays the page out again after each new text, even if it is the same.
  if (clock.textContent !== text) clock.textContent = text;
}
