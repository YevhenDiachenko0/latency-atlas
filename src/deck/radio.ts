// The list of radio links: those that our routes use, and those without a place in the routing, such as short hops, planned and retired links.
import { RADIO_TABS, type RadioListRow, radioRowHtml, radioRows, radioTab, sortRadioRows } from '../text/tables.ts';
import { buttonsOf, onButton } from '../ui/buttons.ts';
import { $, press } from '../ui/dom.ts';

const ALL = radioRows();

/** What to know about the links of a tab. */
const TAB_NOTES: Record<string, string> = {
  metro:
    'One-way times between nearby data centers. Some are old, so we give the year. Millimeter waves are radio waves 1 to 10 mm long, shorter than those of most tower lines.',
  seen: 'None of these is a confirmed radio service. The Japanese stations come from public records, many of them collected by the radio amateur JJ1WTL. US test licenses don’t allow a commercial service.',
  off: 'Some of these links were announced, but we couldn’t find them in service. Others are no longer listed by any operator, though some of those may still run.',
  none: 'We searched public sources in December 2026. A private link may still exist.',
};

/** The page has this text for its first tab already. */
const ON_MAP = 'A row opens the fastest route between the two cities on the map. It can use another link.';

/** The open tab. The page already has its rows, because the build writes them. */
let open = 'mw';
/** Rows that show at first. The style sheet hides the others. */
const few = (): number => (innerWidth <= 560 ? 6 : 8);

function drawTabs(): void {
  $('airtabs').innerHTML = Object.entries(RADIO_TABS)
    .map(([tab, name]) => {
      const count = ALL.filter((row) => radioTab(row) === tab).length;
      if (!count) return '';
      return `<button type="button" data-k="${tab}" aria-pressed="${tab === open}">${name} ${count}</button>`;
    })
    .join('');
}

const openRows = (): RadioListRow[] => sortRadioRows(ALL.filter((row) => radioTab(row) === open));

/** Writes the rows of the open tab. */
function drawRows(): void {
  $('airnote').textContent = TAB_NOTES[open] ?? ON_MAP;
  $('airlist').innerHTML = openRows().map(radioRowHtml).join('');
}
/** Hides all rows but the first ones behind a button. */
function showFew(): void {
  const { length } = openRows();
  $('airlist').classList.remove('all');
  $('airall').textContent = `Show all ${length}`;
  $('airall').hidden = length <= few();
}

function showAll(): void {
  $('airlist').classList.add('all');
  $('airall').hidden = true;
  $('airlist')
    .querySelector<HTMLElement>(`li:nth-child(${few() + 1}) a`)
    ?.focus({ preventScroll: true });
}

export function startRadio(): void {
  drawTabs();
  showFew();
  $('airall').onclick = showAll;
  onButton($('airtabs'), ({ dataset }) => {
    open = dataset.k ?? open;
    for (const button of buttonsOf($('airtabs'))) press(button, button.dataset.k === open);
    drawRows();
    showFew();
  });
}
