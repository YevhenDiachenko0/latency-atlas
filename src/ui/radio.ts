// The list of radio links: those that our routes use, and those without a place in the routing, such as short hops, planned and retired links.
import { RADIO_TABS, type RadioListRow, radioRowHtml, radioRows, radioTab, sortRadioRows } from '../text/tables.ts';
import { $ } from './dom.ts';
import { live } from './state.ts';

const ALL = radioRows();

/** What to know about the links of a tab. */
const TAB_NOTES: Record<string, string> = {
  metro: 'One-way times between nearby data centers. Some are old, so we give the year.',
  seen: 'None of these is a confirmed radio service. The Japanese stations come from public records, many of them collected by the radio amateur JJ1WTL. US test licenses don’t allow a commercial service.',
  off: 'Some of these links were announced, but we couldn’t find them in service. Others are no longer listed by any operator, though some of those may still run.',
  none: 'We searched public sources in December 2026. A private link may still exist.',
};

/** Draws the list for the open tab. */
export function drawRadioList(): void {
  $('airtabs').innerHTML = Object.entries(RADIO_TABS)
    .map(([tab, name]) => {
      const count = ALL.filter((row) => radioTab(row) === tab).length;
      if (!count) return '';
      return `<button type="button" data-k="${tab}" aria-pressed="${tab === live.radioTab}">${name} ${count}</button>`;
    })
    .join('');
  const rows = sortRadioRows(ALL.filter((row) => radioTab(row) === live.radioTab));
  $('airnote').textContent = TAB_NOTES[live.radioTab] ?? '';
  $('airlist').innerHTML = rows.map(radioRowHtml).join('');
  $('airlist').classList.remove('all');
  $('airall').textContent = `Show all ${rows.length}`;
  // style.css hides all rows after these until the visitor asks for them.
  $('airall').hidden = rows.length <= (innerWidth <= 560 ? 6 : 8);
  const count = (state: RadioListRow['st']) => ALL.filter((row) => row.st === state && row.k !== 'none').length;
  $('airsay').textContent =
    `This list holds the radio and laser links that public sources mention. In December 2026 we found ${count('live')} in service or announced. For ${count('old')} more we have only an old time.`;
}
