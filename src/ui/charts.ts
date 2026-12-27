import { $, calm } from './dom.ts';

export function race() {
  // the length of a bar is its travel time. The race runs once, when the reader gets here: 200 milliseconds on screen for each real one
  const B = [...document.querySelectorAll('.trk')];
  for (const t of B) t.closest('article').style.setProperty('--w', t.dataset.ms / 27.18);
  if (calm) return;
  new IntersectionObserver(
    (e, o) => {
      if (!e[0].isIntersecting) return;
      o.disconnect();
      for (const t of B)
        t.firstElementChild.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
          duration: t.dataset.ms * 200,
          fill: 'backwards',
        });
    },
    { threshold: 0.25 },
  ).observe($('tracks'));
}
export function scale() {
  // from a chip to a blink, each step ten times longer
  const L = (ns) => ((Math.log10(ns) - 1) / 8) * 100,
    it = [
      [13.9, '13.9 ns', 'a special chip reacts to a new price', 60],
      [3336, '3.3 µs', 'light covers one kilometer', 240],
      [46000, 'up to 46 µs', 'the lead in half of London races', 150],
      [87000, '87 µs', 'nearby exchanges, by radio', 105, 'mw'],
      [350000, '350 µs', 'a speed bump', 60],
      [2286000, '2.29 ms', 'London to Frankfurt by tower', 240, 'mw'],
      [4e6, 'under 4 ms', 'Chicago to New York by tower', 195, 'mw'],
      [25e6, 'under 25 ms', 'New York to London by shortwave', 150, 'hf'],
      [31.6e6, '20 to 50 ms', 'a small US order is carried out', 105],
      [1e8, '100 to 400 ms', 'an eye blink', 60],
    ];
  $('scale').innerHTML =
    '<div class="ax"></div>' +
    ['10 ns', '100 ns', '1 µs', '10 µs', '100 µs', '1 ms', '10 ms', '100 ms', '1 s']
      .map(
        (t, i) =>
          `<span class="tk" style="left:${(i / 8) * 100}%${i === 0 ? ';transform:none' : i === 8 ? ';transform:translateX(-100%)' : ''}">${t}</span>`,
      )
      .join('') +
    [
      [2e7, 5e7],
      [1e8, 4e8],
    ]
      .map(([a, b]) => `<span class="sp" style="left:${L(a)}%;width:${L(b) - L(a)}%"></span>`)
      .join('') +
    it
      .map(
        ([u, b, t, h, k]) =>
          `<p class="it${k ? ' ' + k : ''}" style="left:${L(u)}%;--h:${h}px"><b><span>${b}</span></b><span>${t}</span></p>`,
      )
      .join('') +
    tall(it);
}
function tall(it) {
  // the same ruler upright, for windows up to 1,180 px
  const small = innerWidth < 350,
    P = small ? 94 : 84,
    y = (ns) => (Math.log10(ns) - 1) * P + 10,
    H = 8 * P + 20,
    Y = it.map((q) => y(q[0]));
  for (let k = 0; k < 400; k++)
    for (let i = 1; i < Y.length; i++) {
      const d = (small ? 65 : innerWidth < 480 ? 56 : 44) - (Y[i] - Y[i - 1]);
      if (d > 0) {
        Y[i - 1] -= d / 2;
        Y[i] += d / 2;
      }
    }
  return `<div class="tall" style="height:${H}px"><svg width="110" height="${H}"><path d="M62 10V${H - 10}" stroke="currentColor" stroke-width="2"/>${['10 ns', '100 ns', '1 µs', '10 µs', '100 µs', '1 ms', '10 ms', '100 ms', '1 s'].map((t, i) => `<path d="M56 ${10 + i * P}h12" stroke="currentColor" stroke-width="2"/><text x="50" y="${14.5 + i * P}" text-anchor="end">${t}</text>`).join('')}${[
    [2e7, 5e7],
    [1e8, 4e8],
  ]
    .map(([a, b]) => `<path d="M62 ${y(a)}V${y(b)}" stroke="currentColor" stroke-width="9"/>`)
    .join(
      '',
    )}${it.map((q, i) => `<path d="M62 ${y(q[0])}h12L92 ${Y[i]}h13" fill="none" stroke="currentColor" stroke-width="1.5"/>`).join('')}</svg>${it.map((q, i) => `<p style="top:${Y[i]}px"><b>${q[1]}</b>${q[2]}</p>`).join('')}</div>`;
}
