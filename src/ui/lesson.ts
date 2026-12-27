import { apart, book, STEPS } from '../text/lesson.ts';
import { $, calm } from './dom.ts';
import { gloss, mark } from './notes.ts';

let stepNow = 0;
let storyT = 0;
let storyRun = 0;
function storyDraw(t) {
  // the two messages on the road at time t
  const a = $('rd-air', SVGPathElement),
    g = $('rd-fib', SVGPathElement),
    put = (dot, path, f) => {
      const p = path.getPointAtLength(path.getTotalLength() * Math.min(1, f));
      dot.setAttribute('cx', p.x);
      dot.setAttribute('cy', p.y);
    };
  put($('dot-air', SVGCircleElement), a, t / 4);
  put($('dot-fib', SVGCircleElement), g, t / 7.35);
  $('rd-t', SVGTextElement).textContent = stepNow ? (t < 0.005 ? '0' : t.toFixed(t % 1 ? 2 : 0)) + ' ms' : '';
  $('rd-c', SVGTextElement).textContent = stepNow ? 'after the trade in Chicago' : '';
}
let roomAt = 0;
export function storyRoom() {
  // the text box is as high as its longest step, so the page below stays in place
  const b = $('st-p').parentNode,
    w = b.clientWidth;
  if (!w || w === roomAt) return;
  roomAt = w;
  b.style.minHeight = '';
  if (innerWidth <= 620) return;
  const c = b.cloneNode(true),
    h = c.querySelector('h3'),
    p = c.querySelector('div');
  c.removeAttribute('aria-live');
  c.setAttribute('aria-hidden', true);
  c.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${w}px`;
  b.after(c);
  b.style.minHeight =
    Math.max(
      ...STEPS.map((s) => {
        h.textContent = s.h;
        p.innerHTML = s.p.replace(/<sup[^>]*><\/sup>/g, '<sup>00</sup>');
        return c.offsetHeight;
      }),
    ) + 'px';
  c.remove();
}
export function storyGo(i, quick) {
  const s = STEPS[(stepNow = Math.max(0, Math.min(STEPS.length - 1, i)))],
    from = storyT,
    run = ++storyRun,
    show = () => {
      $('bk-chi').innerHTML = book(s.c, 240, apart(s.c), 'futures');
      $('bk-nj').innerHTML = book(s.n, 7500, apart(s.n), 'shares');
      $('duelers').className = s.race ? 'r' + s.race : '';
      $('duelers').setAttribute('aria-hidden', !s.race);
    };
  storyRoom();
  $('st-h').textContent = s.h;
  $('st-p').innerHTML = s.p;
  mark($('st-p'));
  gloss($('st-p'));
  for (const [k, b] of [...$('st-n').children].entries())
    b.setAttribute('aria-current', k === stepNow ? 'step' : 'false');
  $('st-back').disabled = !stepNow;
  $('st-next').textContent = stepNow === STEPS.length - 1 ? 'Start again' : 'Next step';
  if (quick || calm || s.t <= from) {
    storyT = s.t;
    storyDraw(s.t);
    show();
    return;
  }
  const ms = 520 * (s.t - from),
    t0 = performance.now(),
    f = (now) => {
      if (run !== storyRun) return;
      const u = Math.min(1, (now - t0) / ms);
      storyDraw((storyT = from + (s.t - from) * u));
      u < 1 ? requestAnimationFrame(f) : show();
    };
  if (s.t - from > 1 && stepNow === 2) show();
  requestAnimationFrame(f);
}
export function story() {
  const T = [...Array(8)]
    .map((_, i) => `<use href="#i-tower" x="${26 + i * 58}" y="26" width="30" height="30"/>`)
    .join('');
  $('road').innerHTML =
    `<svg viewBox="0 0 488 176" role="img" aria-label="The two links from Chicago to New Jersey: radio towers above, a fiber-optic cable below"><g class="tw">${T}</g><path id="rd-air" d="M41 30H447"/><path class="gr" d="M8 58H480"/><path id="rd-fib" d="M41 58C41 128 92 134 150 118S246 96 300 124S447 142 447 58"/><text x="244" y="15" text-anchor="middle" class="ta">radio towers, just under 4 ms</text><text x="244" y="166" text-anchor="middle" class="tf">fiber-optic cable, 7.35 ms</text><text id="rd-t" x="244" y="80" text-anchor="middle"></text><text id="rd-c" x="244" y="95" text-anchor="middle"></text><circle id="dot-fib" r="6.500"/><circle id="dot-air" r="6.500"/></svg>`;
  $('st-n').innerHTML = STEPS.map(
    (s, i) => `<button type="button" aria-label="Step ${i + 1}: ${s.h}">${i + 1}</button>`,
  ).join('');
  $('st-n').onclick = (e) => {
    const i = [...$('st-n').children].indexOf(e.target.closest('button'));
    if (i >= 0) storyGo(i);
  };
  $('st-back').onclick = () => storyGo(stepNow - 1);
  $('st-next').onclick = () => {
    if (stepNow === STEPS.length - 1) {
      storyT = 0;
      storyGo(0, true);
    } else storyGo(stepNow + 1);
  };
  storyGo(0, true);
}
