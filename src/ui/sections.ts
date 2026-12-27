// Starts all sections below the map, one after the other.
import { DETOUR, FIT } from '../model/routes.ts';
import { escapeHtml } from '../text/format.ts';
import { allSources } from '../text/sources.ts';
import { startBandwidth } from './bandwidth.ts';
import { buttonsOf, onButton } from './buttons.ts';
import { mediaRace, timeScale } from './charts.ts';
import { startCosts } from './costs.ts';
import { $, press } from './dom.ts';
import { scrollToMap } from './input/jump.ts';
import { startLesson } from './lesson.ts';
import { drawTokyo } from './metro/tokyo.ts';
import { drawTriangles } from './metro/triangles.ts';
import { gloss } from './notes.ts';
import { startOrb } from './orb.ts';
import { drawRadioList } from './radio.ts';
import { connectLinkList, drawLinkList } from './sources.ts';
import { satelliteDuel } from './space.ts';
import { live } from './state.ts';
import { timesInput } from './times.ts';

const percent = (factor: number): number => Math.round((factor - 1) * 100);
/** The numbers in the text about calculated times come from the calculation itself. */
function fillInFit(): void {
  const values: Record<string, number> = {
    sea: percent(DETOUR.sea),
    land: percent(DETOUR.land),
    n: FIT.n,
    lo: FIT.lo,
    hi: FIT.hi,
  };
  for (const place of document.querySelectorAll<HTMLElement>('.fit'))
    place.textContent = String(values[place.dataset.v ?? '']);
}

/** The list of radio links shows a few rows of the open tab, and all of them after a press on the button below. */
function radioLists(): void {
  $('airall').onclick = () => {
    $('airlist').classList.add('all');
    $('airall').hidden = true;
    const firstNewRow = innerWidth <= 560 ? 7 : 9;
    $('airlist')
      .querySelector<HTMLElement>(`li:nth-child(${firstNewRow}) :is(button,a)`)
      ?.focus({ preventScroll: true });
  };
  drawRadioList();
  onButton($('airtabs'), ({ dataset }) => {
    live.radioTab = dataset.k ?? live.radioTab;
    // The list draws its tabs anew, so the open one gets the focus back.
    drawRadioList();
    buttonsOf($('airtabs'))
      .find((button) => button.dataset.k === live.radioTab)
      ?.focus({ preventScroll: true });
  });
}

/** How many dB very heavy rain takes from a signal in 1 km, for each frequency in GHz. */
const RAIN_LOSS: [frequency: number, loss: number][] = [
  [6, 0.35],
  [11, 2.05],
  [18, 4.9],
  [23, 7],
  [80, 18.9],
];
function rainChart(): void {
  const rows = RAIN_LOSS.map(([frequency, loss]) => {
    const left = 100 * 10 ** (-loss / 10);
    return `<div><b>${frequency} GHz</b><u><i style="width:${left.toFixed(1)}%"></i></u><em>${left < 10 ? left.toFixed(1) : Math.round(left)}%<small></small></em></div>`;
  });
  $('fade').innerHTML =
    `<p>Signal left after 1 km of very heavy rain (50 mm an hour), calculated<sup data-f="rain-80ghz"></sup></p>${rows.join('')}`;
}

/** How often each kind of solar flare happens in a cycle of 11 years, in the order of the text. */
const FLARES = [350, 175, 8];
const DOTS_PER_ROW = 50;
/** One dot for each solar flare. */
function flareDots(): void {
  document.querySelectorAll('.sunny dd').forEach((text, k) => {
    const count = FLARES[k];
    const dots = Array.from(
      { length: count },
      (_, i) => `M${(i % DOTS_PER_ROW) + 0.5} ${Math.floor(i / DOTS_PER_ROW) + 0.5}h0`,
    );
    text.insertAdjacentHTML(
      'beforeend',
      `<svg class="fl" viewBox="0 0 ${DOTS_PER_ROW} ${Math.ceil(count / DOTS_PER_ROW)}" aria-hidden="true"><path d="${dots.join('')}"/></svg>`,
    );
  });
  document.querySelector('.sunny dl')?.insertAdjacentHTML('afterend', '<p class="dots">One dot is one flare.</p>');
}

/** The list of all sources is long, so it's made when somebody opens it. */
function sourceList(): void {
  $('allsrc').ontoggle = () => {
    if ($('srcs').children.length) return;
    $('srcs').innerHTML = [...allSources()]
      .sort(([, p], [, q]) => p.localeCompare(q, 'en', { numeric: true }))
      .map(
        ([url, title]) =>
          `<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(title)}</a></li>`,
      )
      .join('');
  };
}

function satellites(): void {
  $('lag').oninput = satelliteDuel;
  onButton($('aim'), (chosen) => {
    live.laserAim = chosen.dataset.n === '1' ? 1 : 0;
    for (const button of buttonsOf($('aim'))) press(button, button === chosen);
    satelliteDuel();
  });
  satelliteDuel();
}

/** The texts in which the first use of a trading word becomes a button that opens its meaning. */
const WITH_WORDS =
  '.story .trio p,.cost .lede,.cost .trio p,.media .lede,#tracks p,#bandwidth .trio p,.metro .lede,.rainy p,.sunny p,.facts p';

/** The bar with the parts of the page shows the current part. On phones it steps aside while the reader scrolls down. */
function contents(): void {
  const bar = $('toc');
  const links = [...bar.querySelectorAll('a')];
  const parts = links.map((link) => $(link.hash.slice(1)));

  const showCurrent = () => {
    const line = innerHeight * 0.35;
    const current = Math.max(
      0,
      parts.findLastIndex((part) => part.getBoundingClientRect().top <= line),
    );
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const link = links[current];
    if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft = link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
  };
  // Only the line at 35% of the window counts, so it runs when a part crosses that line.
  const observer = new IntersectionObserver(showCurrent, { rootMargin: '-35% 0px -64% 0px' });
  for (const part of parts) observer.observe(part);
  showCurrent();

  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    const belowMap = y > innerHeight * 0.5;
    bar.classList.toggle('on', belowMap);
    if (Math.abs(y - lastY) > 8) {
      bar.classList.toggle('away', y > lastY && belowMap);
      lastY = y;
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  bar.addEventListener('focusin', () => bar.classList.remove('away'));
  $('tomap').onclick = (event) => {
    event.preventDefault();
    scrollToMap(true);
  };
}

/** Fills all sections below the map. */
export function startSections(): void {
  fillInFit();
  radioLists();
  rainChart();
  flareDots();
  sourceList();
  satellites();
  drawTriangles();
  drawTokyo();
  mediaRace();
  timeScale();
  startOrb();
  timesInput();
  connectLinkList();
  drawLinkList();
  startLesson();
  startCosts();
  startBandwidth();
  for (const text of document.querySelectorAll(WITH_WORDS)) gloss(text);
  contents();
}
