// The two drawings of the section on weather: what rain leaves of a signal, and how often the sun has flares.
import { $ } from '../ui/dom.ts';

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

export function startWeather(): void {
  rainChart();
  flareDots();
}
