// The lesson about fast trading: one price move in seven steps, with two order books and the two links between them.
import { orderBookTable, STEPS, spreadInWords } from '../text/lesson.ts';
import { buttonsOf, onButton } from './buttons.ts';
import { $, calm } from './dom.ts';
import { gloss, numberNotes } from './notes.ts';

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
  const { c: chicago, n: newJersey, race } = STEPS[step];
  $('bk-chi').innerHTML = orderBookTable(chicago, 240, spreadInWords(chicago), 'futures');
  $('bk-nj').innerHTML = orderBookTable(newJersey, 7500, spreadInWords(newJersey), 'shares');
  $('duelers').className = race ? `r${race}` : '';
  $('duelers').setAttribute('aria-hidden', String(!race));
}

let measuredWidth = 0;
/** Makes the text box as high as its longest step, so that the page below stays in place. A hidden copy of the box measures all steps. */
export function storyRoom(): void {
  const box = $('st-p').parentElement;
  if (!box) return;
  const width = box.clientWidth;
  if (!width || width === measuredWidth) return;
  measuredWidth = width;
  box.style.minHeight = '';
  if (innerWidth <= 620) return;
  // A copy of an HTML element is one too.
  const copy = box.cloneNode(true) as HTMLElement;
  const title = copy.querySelector('h3');
  const text = copy.querySelector('div');
  if (!title || !text) return;
  copy.removeAttribute('aria-live');
  copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${width}px`;
  box.after(copy);
  const heights = STEPS.map((s) => {
    title.textContent = s.h;
    // The numbers of the notes come later, but they need room too.
    text.innerHTML = s.p.replace(/<sup[^>]*><\/sup>/g, '<sup>00</sup>');
    return copy.offsetHeight;
  });
  box.style.minHeight = `${Math.max(...heights)}px`;
  copy.remove();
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
  const { t: end, h: title, p: text } = STEPS[step];
  storyRoom();
  $('st-h').textContent = title;
  $('st-p').innerHTML = text;
  numberNotes($('st-p'));
  gloss($('st-p'));
  buttonsOf($('st-n')).forEach((button, i) => {
    button.setAttribute('aria-current', i === step ? 'step' : 'false');
  });
  $('st-back', HTMLButtonElement).disabled = step === 0;
  $('st-next').textContent = step === STEPS.length - 1 ? 'Start again' : 'Next step';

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

const ROAD = `<svg viewBox="0 0 488 176" role="img" aria-label="The two links from Chicago to New Jersey: radio towers above, a fiber-optic cable below"><g class="tw">${Array.from({ length: 8 }, (_, i) => `<use href="#i-tower" x="${26 + i * 58}" y="26" width="30" height="30"/>`).join('')}</g><path id="rd-air" d="M41 30H447"/><path class="gr" d="M8 58H480"/><path id="rd-fib" d="M41 58C41 128 92 134 150 118S246 96 300 124S447 142 447 58"/><text x="244" y="15" text-anchor="middle" class="ta">radio towers, just under 4 ms</text><text x="244" y="166" text-anchor="middle" class="tf">fiber-optic cable, 7.35 ms</text><text id="rd-t" x="244" y="80" text-anchor="middle"></text><text id="rd-c" x="244" y="95" text-anchor="middle"></text><circle id="dot-fib" r="6.500"/><circle id="dot-air" r="6.500"/></svg>`;

export function startLesson(): void {
  $('road').innerHTML = ROAD;
  $('st-n').innerHTML = STEPS.map(
    (s, i) => `<button type="button" aria-label="Step ${i + 1}: ${s.h}">${i + 1}</button>`,
  ).join('');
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
