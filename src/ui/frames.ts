// Asks the browser for the next frame of the map. While nothing moves there are no frames, so a map that stands still takes no power.

let draw: FrameRequestCallback | null = null;
let asked = false;

function frame(now: number): void {
  asked = false;
  draw?.(now);
}

/** Asks for one more frame. Whoever changes something that the map shows calls this, and whatever moves calls it in every frame. */
export function wake(): void {
  if (asked || !draw) return;
  asked = true;
  requestAnimationFrame(frame);
}

/** From now on `drawFrame` draws the frames. */
export function startFrames(drawFrame: FrameRequestCallback): void {
  draw = drawFrame;
  wake();
}

/** True if the next frame is on its way. */
export const awake = (): boolean => asked;

// ---------- waiting

export const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
export const nextFrame = (): Promise<number> => new Promise(requestAnimationFrame);
