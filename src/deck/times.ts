// The table of one-way times between the main cities, with its weather buttons and its keys.
import { iconSvg, WEATHER_ICONS } from '../text/format.ts';
import { GRID_CITIES, gridRows } from '../text/tables.ts';
import type { WeatherId } from '../types.ts';
import { buttonsOf, onButton } from '../ui/buttons.ts';
import { $, press } from '../ui/dom.ts';
import { closest } from '../ui/input/event.ts';

const WEATHERS: [id: WeatherId, name: string][] = [
  ['clear', 'Clear'],
  ['rain', 'Rain'],
  ['storm', 'Solar storm'],
  ['both', 'Both'],
];

/** The Tab key stops only once in the table. The arrow keys go on from there. */
function oneTabStop(table: HTMLTableElement, stop: Element | null): void {
  for (const cell of table.querySelectorAll<HTMLElement>('td a')) cell.tabIndex = cell === stop ? 0 : -1;
}

/** The table comes with the page, for clear weather. A button writes it again for other weather. */
function weatherButtons(table: HTMLTableElement): void {
  $('wxt').innerHTML = WEATHERS.map(
    ([id, name]) =>
      `<button type="button" data-k="${id}" aria-pressed="${id === 'clear'}">${iconSvg(WEATHER_ICONS[id])}${name}</button>`,
  ).join('');
  onButton($('wxt'), (chosen) => {
    const weather = WEATHERS.find(([id]) => id === chosen.dataset.k)?.[0] ?? 'clear';
    for (const button of buttonsOf($('wxt'))) press(button, button === chosen);
    table.innerHTML = gridRows(weather);
    oneTabStop(table, table.querySelector('td a'));
  });
}

/** Row and column of a cell in the list of cities. */
function placeOf(cell: HTMLElement): number[] {
  return (cell.dataset.p ?? '').split('-').map((id) => GRID_CITIES.indexOf(id));
}

/** Lights up the two headings of a cell and says the cell in words in the corner. */
function describe(table: HTMLTableElement, cell: HTMLElement | null): void {
  for (const heading of table.querySelectorAll('.on')) heading.classList.remove('on');
  const corner = table.querySelector('thead .name');
  if (!corner) return;
  if (!cell) {
    corner.innerHTML = 'From (rows)<br>To (columns)';
    return;
  }
  const [row, column] = placeOf(cell);
  table.tBodies[0].rows[row].cells[0].classList.add('on');
  table.tHead?.rows[0].cells[column + 1].classList.add('on');
  // The label ends with the time: New York to London, under 25.0 ms.
  const label = cell.getAttribute('aria-label') ?? '';
  const comma = label.lastIndexOf(', ');
  corner.innerHTML = `${label.slice(0, comma)}<b>${label.slice(comma + 2)}</b>`;
}

const STEPS: Partial<Record<string, [rows: number, columns: number]>> = {
  ArrowRight: [0, 1],
  ArrowLeft: [0, -1],
  ArrowDown: [1, 0],
  ArrowUp: [-1, 0],
};
/** The next cell in the direction of the key. No city has a time to itself, so the empty cells are skipped. */
function nextCell(table: HTMLTableElement, cell: HTMLElement, [rows, columns]: [number, number]): HTMLElement | null {
  const [row, column] = placeOf(cell);
  const steps = row + rows === column + columns ? 2 : 1;
  const from = GRID_CITIES[row + steps * rows];
  const to = GRID_CITIES[column + steps * columns];
  return table.querySelector<HTMLElement>(`[data-p="${from}-${to}"]`);
}

/** Mouse and arrow keys in the table. */
function tableInput(table: HTMLTableElement): void {
  const cellOf = (event: Event): HTMLElement | null => closest(event, '[data-p]');
  table.addEventListener('pointerover', (event) => describe(table, cellOf(event)));
  table.addEventListener('pointerleave', () => {
    // The cell under the keyboard is described again when the mouse has left.
    describe(table, table.querySelector<HTMLElement>('[data-p]:focus-visible'));
  });
  table.addEventListener('focusin', (event) => describe(table, cellOf(event)));
  table.addEventListener('focusout', () => describe(table, null));
  table.addEventListener('keydown', (event) => {
    const step = STEPS[event.key];
    const cell = cellOf(event);
    if (!step || !cell) return;
    event.preventDefault();
    const next = nextCell(table, cell, step);
    if (!next) return;
    oneTabStop(table, next);
    next.focus();
  });
}

export function startTimes(): void {
  const table = $('grid', HTMLTableElement);
  weatherButtons(table);
  oneTabStop(table, table.querySelector('td a'));
  tableInput(table);
}
