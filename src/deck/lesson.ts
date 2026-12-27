// The lesson about fast trading: one price move in seven steps, with two order books and the two links between them.
import { bookInChicago, bookInNewJersey, STEPS } from '../text/lesson.ts';
import { buttonsOf, onButton } from '../ui/buttons.ts';
import { $, calm } from '../ui/dom.ts';

/** Travel time from Chicago to New Jersey in ms, by tower and by cable. */
const BY_TOWER = 4;
const BY_CABLE = 7.35;
/** Each millisecond of the story takes this many on the screen. */
const SLOW_MOTION = 520;
/** The step with old prices in New Jersey. Its order books appear at once, not at the end of the way, because Chicago already has its new price. */
const OLD_PRICES = 2;

let step = 0;
/** Time of the story in ms: how long ago the trade in Chicago was. */
let time = 0;
/** Number of the last animation. A new step stops the one before. */
let run = 0;

function put(dot: SVGCircleElement, path: SVGPathElement, share: number): void {
  const { x, y } = path.getPointAtLength(path.getTotalLength() * Math.min(1, share));
  dot.setAttribute('cx', String(x));
  dot.setAttribute('cy', String(y));
}
function clockText(): string {
  const number = time < 0.005 ? '0' : time.toFixed(time % 1 ? 2 : 0);
  return `${number} ms`;
}
/** The two messages on their way at this moment of the story. */
function drawRoad(): void {
  put($('dot-air', SVGCircleElement), $('rd-air', SVGPathElement), time / BY_TOWER);
  put($('dot-fib', SVGCircleElement), $('rd-fib', SVGPathElement), time / BY_CABLE);
  $('rd-t', SVGTextElement).textContent = step ? clockText() : '';
  $('rd-c', SVGTextElement).textContent = step ? 'after the trade in Chicago' : '';
}
function drawBooks(): void {
  const { race } = STEPS[step];
  $('bk-chi').innerHTML = bookInChicago(STEPS[step]);
  $('bk-nj').innerHTML = bookInNewJersey(STEPS[step]);
  $('duelers').className = race ? `r${race}` : '';
}

/** Lets the story run on to a later moment, then shows the order books of that moment. */
function runTo(end: number): void {
  const from = time;
  const start = performance.now();
  run++;
  const thisRun = run;
  const frame = (now: number) => {
    if (thisRun !== run) return;
    const share = Math.min(1, (now - start) / (SLOW_MOTION * (end - from)));
    time = from + (end - from) * share;
    drawRoad();
    if (share < 1) requestAnimationFrame(frame);
    else drawBooks();
  };
  requestAnimationFrame(frame);
}

function goTo(wanted: number, atOnce = false): void {
  step = Math.max(0, Math.min(STEPS.length - 1, wanted));
  const { t: end } = STEPS[step];
  // All steps stand on the page. The style sheet shows only the one with the class.
  [...$('st-p').children].forEach((text, i) => {
    text.classList.toggle('on', i === step);
  });
  buttonsOf($('st-n')).forEach((button, i) => {
    button.setAttribute('aria-current', i === step ? 'step' : 'false');
  });
  // A disabled button would lose the keyboard.
  if (step === 0 && document.activeElement === $('st-back')) $('st-next').focus();
  $('st-back', HTMLButtonElement).disabled = step === 0;
  $('st-next').textContent = step === STEPS.length - 1 ? 'Start again' : 'Next step';
  // On phones the two traders get their place at once, so that the text below doesn't move while someone reads it.
  $('duelers').setAttribute('aria-hidden', String(!STEPS[step].race));

  if (atOnce || calm || end <= time) {
    run++;
    time = end;
    drawRoad();
    drawBooks();
    return;
  }
  if (step === OLD_PRICES && end - time > 1) drawBooks();
  runTo(end);
}

/** The page comes with the first step, because the build writes it. */
export function startLesson(): void {
  onButton($('st-n'), (button) => goTo(buttonsOf($('st-n')).indexOf(button)));
  $('st-back').onclick = () => goTo(step - 1);
  $('st-next').onclick = () => {
    if (step < STEPS.length - 1) {
      goTo(step + 1);
      return;
    }
    time = 0;
    goTo(0, true);
  };
  goTo(0, true);
}
