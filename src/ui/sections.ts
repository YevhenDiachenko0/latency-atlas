import { DETOUR, FIT } from '../model/routes.ts';
import { esc } from '../text/format.ts';
import { allSrc } from '../text/sources.ts';
import { rates } from './bandwidth.ts';
import { race, scale } from './charts.ts';
import { cost } from './costs.ts';
import { $ } from './dom.ts';
import { toStage } from './input.ts';
import { story } from './lesson.ts';
import { metro, tokyo } from './metro.ts';
import { gloss } from './notes.ts';
import { gridKeys } from './picker.ts';
import { airList } from './radio.ts';
import { ledger, ledgers } from './sources.ts';
import { orb, space } from './space.ts';
import { live } from './state.ts';

function learn() {
  story();
  cost();
  rates();
}
function contents() {
  // the bar with the parts of the page: it shows the current part, and on phones it steps aside while the reader scrolls down
  const T = $('toc'),
    A = [...T.children],
    S0 = A.map((a) => document.querySelector(a.hash));
  let y0 = scrollY;
  const here = () => {
    let k = 0;
    S0.forEach((s, i) => {
      if (s.getBoundingClientRect().top <= innerHeight * 0.35) k = i;
    });
    A.forEach((a, i) => (i === k ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
    const a = A[k];
    if (T.scrollWidth > T.clientWidth) T.scrollLeft = a.offsetLeft - (T.clientWidth - a.offsetWidth) / 2;
  };
  const io = new IntersectionObserver(here, { rootMargin: '-35% 0px -64% 0px' });
  S0.forEach((s) => io.observe(s));
  here();
  addEventListener(
    'scroll',
    () => {
      const y = scrollY;
      T.classList.toggle('on', y > innerHeight * 0.5);
      if (Math.abs(y - y0) > 8) {
        T.classList.toggle('away', y > y0 && y > innerHeight * 0.5);
        y0 = y;
      }
    },
    { passive: true },
  );
  T.addEventListener('focusin', () => T.classList.remove('away'));
  $('tomap').onclick = (e) => {
    e.preventDefault();
    toStage(true);
  };
}
export function below() {
  for (const s of document.querySelectorAll('.fit'))
    s.textContent = {
      sea: Math.round((DETOUR.sea - 1) * 100),
      land: Math.round((DETOUR.land - 1) * 100),
      n: FIT.n,
      lo: FIT.lo,
      hi: FIT.hi,
    }[s.dataset.v];
  $('airall').onclick = () => {
    $('airlist').classList.add('all');
    $('airall').hidden = true;
    $('airlist')
      .querySelector(`li:nth-child(${innerWidth <= 560 ? 7 : 9}) :is(button,a)`)
      ?.focus({ preventScroll: true });
  };
  airList();
  $('airtabs').onclick = (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (k) {
      live.airTab = k;
      airList();
      document.querySelector(`#airtabs [data-k=${k}]`).focus({ preventScroll: true });
    }
  };
  $('fade').innerHTML =
    '<p>Signal left after 1 km of very heavy rain (50 mm an hour)<sup data-f="rain-80ghz"></sup></p>' +
    [
      [6, 0.35],
      [11, 2.05],
      [18, 4.9],
      [23, 7],
      [80, 18.9],
    ]
      .map(([f, d]) => {
        const p = 100 * 10 ** (-d / 10);
        return `<div><b>${f} GHz</b><u><i style="width:${p.toFixed(1)}%"></i></u><em>${p < 10 ? p.toFixed(1) : Math.round(p)}%<small></small></em></div>`;
      })
      .join('');
  document.querySelectorAll('.sunny dd').forEach((d, k) => {
    const n = [350, 175, 8][k];
    d.insertAdjacentHTML(
      'beforeend',
      `<svg class="fl" viewBox="0 0 50 ${Math.ceil(n / 50)}" aria-hidden="true"><path d="${[...Array(n)].map((_, i) => `M${(i % 50) + 0.5} ${((i / 50) | 0) + 0.5}h0`).join('')}"/></svg>`,
    );
  });
  document.querySelector('.sunny dl').insertAdjacentHTML('afterend', '<p class="dots">One dot is one flare.</p>');
  $('allsrc').ontoggle = () => {
    if ($('srcs').children.length) return;
    $('srcs').innerHTML = [...allSrc()]
      .sort((p, q) => p[1].localeCompare(q[1], 'en', { numeric: true }))
      .map(([u, t]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`)
      .join('');
  };
  $('lag').oninput = space;
  $('aim').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    live.aim = +b.dataset.n;
    for (const q of $('aim').children) q.setAttribute('aria-pressed', q === b);
    space();
  };
  space();
  metro();
  tokyo();
  race();
  scale();
  orb();
  gridKeys();
  ledgers();
  ledger();
  learn();
  for (const q of document.querySelectorAll(
    '.story .trio p,.cost .lede,.cost .trio p,.media .lede,#tracks p,#bandwidth .trio p,.metro .lede,.rainy p,.sunny p,.facts p',
  ))
    gloss(q);
  contents();
}
