// Two charts: the race of the media over the same distance, and the scale of times from a chip to a blink.
import { $, calm } from '../ui/dom.ts';

// ---------- the race

/** Time of the slowest medium, glass fiber, in ms. Its bar fills the whole width. */
const LONGEST = 27.18;
/** Each real millisecond takes this many on the screen. */
const SLOW_MOTION = 200;

/** The length of a bar is its travel time. The race runs once, when the reader gets here. */
export function mediaRace(): void {
  const tracks = [...document.querySelectorAll<HTMLElement>('.trk')];
  for (const track of tracks)
    track.closest('article')?.style.setProperty('--w', String(Number(track.dataset.ms) / LONGEST));
  if (calm) return;
  const start: IntersectionObserverCallback = ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    for (const track of tracks)
      track.firstElementChild?.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
        duration: Number(track.dataset.ms) * SLOW_MOTION,
        fill: 'backwards',
      });
  };
  new IntersectionObserver(start, { threshold: 0.25 }).observe($('tracks'));
}

// ---------- the scale of times

interface Moment {
  /** Where it stands on the scale, in nanoseconds. */
  ns: number;
  time: string;
  text: string;
  /** Length of the line from the scale to the text, in pixels. */
  height: number;
  medium?: 'mw' | 'hf';
}
const MOMENTS: Moment[] = [
  { ns: 13.9, time: '13.9 ns', text: 'a special chip reacts to a new price', height: 60 },
  { ns: 3336, time: '3.3 µs', text: 'light covers one kilometer', height: 240 },
  { ns: 46000, time: 'up to 46 µs', text: 'the lead in half of London races', height: 150 },
  { ns: 87000, time: '87 µs', text: 'between New Jersey exchanges', height: 105, medium: 'mw' },
  { ns: 350000, time: '350 µs', text: 'a speed bump', height: 60 },
  { ns: 2286000, time: '2.29 ms', text: 'London to Frankfurt by tower', height: 240, medium: 'mw' },
  { ns: 4e6, time: 'under 4 ms', text: 'Chicago to New York by tower', height: 195, medium: 'mw' },
  { ns: 25e6, time: 'under 25 ms', text: 'New York to London by shortwave', height: 150, medium: 'hf' },
  { ns: 31.6e6, time: '20 to 50 ms', text: 'a small US order is carried out', height: 105 },
  { ns: 1e8, time: '100 to 400 ms', text: 'an eye blink', height: 60 },
];
/** The two times that are a range, in nanoseconds. */
const RANGES: [from: number, to: number][] = [
  [2e7, 5e7],
  [1e8, 4e8],
];
const MARKS = ['10 ns', '100 ns', '1 µs', '10 µs', '100 µs', '1 ms', '10 ms', '100 ms', '1 s'];
/** Steps from the first mark to the last one. Each step is ten times longer than the one before. */
const STEPS = MARKS.length - 1;
/** How many steps a time stands behind the first mark of 10 ns. */
const stepsTo = (ns: number): number => Math.log10(ns) - 1;

function markStyle(i: number): string {
  // The first and the last mark must not stand out over the ends of the scale.
  if (i === 0) return ';transform:none';
  return i === STEPS ? ';transform:translateX(-100%)' : '';
}

/** The scale from left to right, for wide windows. */
function lyingScale(): string {
  const left = (ns: number) => (stepsTo(ns) / STEPS) * 100;
  const marks = MARKS.map(
    (text, i) => `<span class="tk" style="left:${(i / STEPS) * 100}%${markStyle(i)}">${text}</span>`,
  );
  const ranges = RANGES.map(
    ([from, to]) => `<span class="sp" style="left:${left(from)}%;width:${left(to) - left(from)}%"></span>`,
  );
  const moments = MOMENTS.map(
    ({ ns, time, text, height, medium }) =>
      `<p class="it${medium ? ` ${medium}` : ''}" style="left:${left(ns)}%;--h:${height}px"><b><span>${time}</span></b><span>${text}</span></p>`,
  );
  return `<div class="ax"></div>${marks.join('')}${ranges.join('')}${moments.join('')}`;
}

/** Room for one text on the upright scale, in pixels. On narrow windows a text needs more lines. */
function roomForText(): number {
  if (innerWidth < 350) return 65;
  return innerWidth < 480 ? 56 : 44;
}

/** Moves the texts apart until none covers the next one. */
function spread(wanted: number[], room: number): number[] {
  const places = [...wanted];
  for (let round = 0; round < 400; round++) {
    for (let i = 1; i < places.length; i++) {
      const missing = room - (places[i] - places[i - 1]);
      if (missing > 0) {
        places[i - 1] -= missing / 2;
        places[i] += missing / 2;
      }
    }
  }
  return places;
}

/** The same scale upright, for windows up to 1,180 pixels. */
function uprightScale(): string {
  const step = innerWidth < 350 ? 94 : 84;
  const height = STEPS * step + 20;
  const y = (ns: number) => stepsTo(ns) * step + 10;
  const places = spread(
    MOMENTS.map(({ ns }) => y(ns)),
    roomForText(),
  );
  const marks = MARKS.map(
    (text, i) =>
      `<path d="M56 ${10 + i * step}h12" stroke="currentColor" stroke-width="2"/><text x="50" y="${14.5 + i * step}" text-anchor="end">${text}</text>`,
  );
  const ranges = RANGES.map(
    ([from, to]) => `<path d="M62 ${y(from)}V${y(to)}" stroke="currentColor" stroke-width="9"/>`,
  );
  const lines = MOMENTS.map(
    ({ ns }, i) =>
      `<path d="M62 ${y(ns)}h12L92 ${places[i]}h13" fill="none" stroke="currentColor" stroke-width="1.5"/>`,
  );
  const texts = MOMENTS.map(({ time, text }, i) => `<p style="top:${places[i]}px"><b>${time}</b>${text}</p>`);
  return `<div class="tall" style="height:${height}px"><svg width="110" height="${height}"><path d="M62 10V${height - 10}" stroke="currentColor" stroke-width="2"/>${marks.join('')}${ranges.join('')}${lines.join('')}</svg>${texts.join('')}</div>`;
}

/** Draws the scale in both forms. The style sheet shows the one that fits the window. */
export function timeScale(): void {
  const draw = (): void => {
    $('scale').innerHTML = lyingScale() + uprightScale();
  };
  draw();
  // On the upright scale the room for a text depends on the width of the window.
  for (const width of [349.9, 479.9]) {
    matchMedia(`(max-width:${width}px)`).addEventListener('change', draw);
  }
}
