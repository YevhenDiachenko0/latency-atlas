/// <reference lib="dom" />
// A clock for the page that moves only when the maker of the moving pictures says so, and a mouse pointer that a picture can show.
// So every recording gets the same pictures, however slow the computer is.

export interface Recorder {
  /** From now on time stands still until the next step. */
  freeze(): void;
  /** Moves the time on by some ms and lets the page do what is due. */
  step(ms: number): void;
  /** Waits until the last step is on the screen. */
  painted(): Promise<void>;
  /** The drawn pointer starts to move to this element. */
  pointAt(selector: string): void;
  /** Draws a ring around the pointer, as a sign for a click. */
  ring(): void;
}

declare global {
  interface Window {
    recorder: Recorder;
  }
}

/** Runs in the page before its own scripts. It can use nothing from outside, so everything it needs stands inside. */
export function installRecorder(moment: number): void {
  // ---------- the clock
  const realNow = performance.now.bind(performance);
  const realFrame = window.requestAnimationFrame.bind(window);
  const realCancelFrame = window.cancelAnimationFrame.bind(window);
  const realTimeout = window.setTimeout.bind(window);
  const realClearTimeout = window.clearTimeout.bind(window);
  const frames = new Map<number, FrameRequestCallback>();
  const timers = new Map<number, { due: number; run: () => void }>();
  let frozen = false;
  let now = 0;
  /** Far above the numbers that the browser gives. */
  let lastId = 1_000_000;

  performance.now = () => (frozen ? now : realNow());
  Date.now = () => moment + performance.now();

  const waitForStep = (run: FrameRequestCallback): number => {
    frames.set(++lastId, run);
    return lastId;
  };
  window.requestAnimationFrame = (run) =>
    frozen ? waitForStep(run) : realFrame((time) => (frozen ? waitForStep(run) : run(time)));
  window.cancelAnimationFrame = (id) => {
    if (!frames.delete(id)) realCancelFrame(id);
  };
  const timeout = (run: () => void, delay = 0): number => {
    if (!frozen) return realTimeout(run, delay);
    timers.set(++lastId, { due: now + delay, run });
    return lastId;
  };
  const clearTimer = (id?: number): void => {
    if (id !== undefined && !timers.delete(id)) realClearTimeout(id);
  };
  Object.assign(window, { setTimeout: timeout, clearTimeout: clearTimer });

  /** Movements that the style sheet makes. */
  function stepStyles(ms: number): void {
    for (const animation of document.getAnimations()) {
      const end = Number(animation.effect?.getComputedTiming().endTime);
      if (animation.playState === 'running') animation.pause();
      const time = Number(animation.currentTime ?? 0) + ms;
      if (time >= end) animation.finish();
      else animation.currentTime = time;
    }
  }

  // ---------- the pointer
  const TRAVEL = 850;
  const RING = 420;
  const sign = document.createElement('div');
  sign.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;display:none';
  sign.innerHTML = `<i style="position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;border:2px solid #fff;box-sizing:border-box"></i>
    <svg width="26" height="26" viewBox="0 0 24 24" style="position:absolute;left:-3px;top:-2px;filter:drop-shadow(0 1px 2px #0009)">
      <path d="M3 2l7 19 2.6-7.6L20 11z" fill="#fff" stroke="#071d33" stroke-width="1.4"/>
    </svg>`;
  const pointer = { x: innerWidth * 0.62, y: innerHeight * 0.7 };
  let from = { ...pointer };
  let to = from;
  let started = 0;
  let clicked = Number.NEGATIVE_INFINITY;

  function drawPointer(): void {
    const share = Math.min(1, (now - started) / TRAVEL);
    const eased = share * share * (3 - 2 * share);
    pointer.x = from.x + (to.x - from.x) * eased;
    pointer.y = from.y + (to.y - from.y) * eased;
    sign.style.transform = `translate(${pointer.x}px,${pointer.y}px)`;
    const age = Math.min(1, (now - clicked) / RING);
    const ring = sign.querySelector('i');
    if (!ring) return;
    ring.style.opacity = String(1 - age);
    ring.style.transform = `scale(${0.35 + 0.65 * age})`;
  }

  /** The middle of an element. On the weather buttons the pointer stays in the corner, so that it doesn't hide the time. */
  function placeOn(selector: string): { x: number; y: number } {
    const box = document.querySelector(selector)?.getBoundingClientRect();
    if (!box) throw new Error(`Nothing on the page is ${selector}`);
    if (selector.startsWith('#wx')) return { x: box.right - 9, y: box.bottom - 5 };
    return { x: box.left + Math.min(box.width / 2, 150), y: box.top + box.height / 2 };
  }

  window.recorder = {
    freeze() {
      now = realNow();
      frozen = true;
    },
    step(ms) {
      now += ms;
      for (const [id, { due, run }] of [...timers]) {
        if (due > now) continue;
        timers.delete(id);
        run();
      }
      const due = [...frames.values()];
      frames.clear();
      for (const run of due) run(now);
      stepStyles(ms);
      drawPointer();
    },
    painted: () => new Promise((resolve) => realFrame(() => realFrame(() => resolve()))),
    pointAt(selector) {
      if (!sign.isConnected) document.documentElement.append(sign);
      sign.style.display = '';
      from = { ...pointer };
      to = placeOn(selector);
      started = now;
    },
    ring() {
      clicked = now;
    },
  };
}
