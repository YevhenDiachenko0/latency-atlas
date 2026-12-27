// The list of all links with their sources, one row each: search, kinds and order. What stands inside a row is written when it's opened.

import { otherNames as AKA } from '../data/other-names.ts';
import { allLinks, city, usedLinks } from '../model/routes.ts';
import { escapeHtml, searchText } from '../text/format.ts';
import type { LinkKind } from '../text/links.ts';
import { cityName, linkEvidence } from '../text/links.ts';
import { MAP } from '../text/pages.ts';
import { allSources, factsOf } from '../text/sources.ts';
import { FIRST_LINKS as FEW, LINK_ORDERS, linkKind, linkRow } from '../text/tables.ts';
import type { Link } from '../types.ts';
import { buttonsOf, onButton } from '../ui/buttons.ts';
import { $, press } from '../ui/dom.ts';
import { sourcesLoaded } from './load.ts';

type Kind = 'all' | LinkKind;
const KINDS: Record<Kind, string> = {
  all: 'All',
  mw: 'Microwave',
  hf: 'Shortwave',
  hy: 'Radio and cable',
  fib: 'Cable',
};
type Order = keyof typeof LINK_ORDERS;
const ORDERS: Record<Order, string> = {
  top: 'main cities first',
  ms: 'fastest first',
  name: 'by name',
  bw: 'highest bandwidth first',
};

/** What the visitor has chosen. */
const choice: { kind: Kind; search: string; order: Order; all: boolean } = {
  kind: 'all',
  search: '',
  order: 'top',
  all: false,
};

/** Other words for a city, such as its country. Not every place has some. */
const otherWords: Record<string, string | undefined> = AKA;
/** Everything that the search looks at. */
function wordsOf(link: Link): string {
  const known = factsOf(link);
  return searchText(
    [cityName(link.a), cityName(link.b), otherWords[link.a], otherWords[link.b], link.op, known?.n, known?.r].join(' '),
  );
}
function matches(link: Link, search: string[]): boolean {
  if (choice.kind !== 'all' && linkKind(link) !== choice.kind) return false;
  if (!search.length) return true;
  const words = wordsOf(link);
  return search.every((word) => words.includes(word));
}

/** The order of the list. A search shows the fastest links first. */
const orderNow = (): Order => (choice.order === 'top' && choice.search.trim() ? 'ms' : choice.order);

function drawKinds(): void {
  $('ledkind').innerHTML = Object.entries(KINDS)
    .map(([kind, name]) => {
      const count = kind === 'all' ? usedLinks.length : usedLinks.filter((link) => linkKind(link) === kind).length;
      return `<button type="button" data-k="${kind}" aria-pressed="${kind === choice.kind}">${name} ${count}</button>`;
    })
    .join('');
}

/** Shows the choice on the buttons, and how many links it finds. */
function showChoice(found: number): void {
  const order = orderNow();
  for (const button of buttonsOf($('ledkind'))) press(button, button.dataset.k === choice.kind);
  for (const button of buttonsOf($('ledhead'))) press(button, button.dataset.by === order);
  const shown = choice.all ? found : Math.min(FEW, found);
  const part = shown < found ? `${shown} of ` : '';
  $('ledsum').textContent = found ? `${part}${found} link${found === 1 ? '' : 's'}, ${ORDERS[order]}` : '';
  $('ledall').hidden = shown === found;
  $('ledall').textContent = `Show all ${found}`;
}

/** Writes the rows that fit the choice. */
function drawRows(): void {
  const search: string[] = searchText(choice.search).split(' ').filter(Boolean);
  const rows = usedLinks.filter((link) => matches(link, search)).sort(LINK_ORDERS[orderNow()]);
  const shown = choice.all ? rows : rows.slice(0, FEW);
  $('ledger').innerHTML =
    shown.map(linkRow).join('') || '<p class="none">Nothing found. Try a city, a cable name or a company.</p>';
  showChoice(rows.length);
}

/** Writes what stands inside a row, when it's opened for the first time. */
async function fillRow(details: HTMLDetailsElement): Promise<void> {
  await sourcesLoaded;
  if (details.children.length > 1) return;
  const link = allLinks[Number(details.dataset.i)];
  const onMap = city[link.a] && city[link.b];
  const see = onMap ? `<a class="see" href="${MAP}#${link.a}-${link.b}">Show on map</a>` : '';
  const more = document.createElement('div');
  more.className = 'more';
  more.innerHTML = `${link.op ? `<p>${escapeHtml(link.op)}</p>` : ''}${linkEvidence(link)}${see}`;
  details.append(more);
}

/** The list of all sources is long, so it's made when somebody opens it. */
async function fillAllSources(): Promise<void> {
  await sourcesLoaded;
  const list = $('srcs');
  if (list.children.length) return;
  list.innerHTML = [...allSources()]
    .sort(([, p], [, q]) => p.localeCompare(q, 'en', { numeric: true }))
    .map(
      ([url, title]) => `<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(title)}</a></li>`,
    )
    .join('');
}

const isKind = (name = ''): name is Kind => Object.hasOwn(KINDS, name);
const isOrder = (name = ''): name is Order => Object.hasOwn(ORDERS, name);

/** Connects the controls of the list. The page already has the first rows, because the build writes them. */
export function startSources(): void {
  drawKinds();
  showChoice(usedLinks.length);
  // The event "toggle" doesn't rise to the list. It can only be caught on its way down.
  $('ledger').addEventListener(
    'toggle',
    (event) => {
      const details = event.target;
      if (details instanceof HTMLDetailsElement && details.open) fillRow(details);
    },
    true,
  );
  $('allsrc').ontoggle = fillAllSources;
  onButton($('ledkind'), ({ dataset: { k: kind } }) => {
    if (!isKind(kind)) return;
    choice.kind = kind;
    choice.all = false;
    drawRows();
  });
  onButton($('ledhead'), ({ dataset: { by: order } }) => {
    if (!isOrder(order)) return;
    choice.order = choice.order === order ? 'top' : order;
    drawRows();
  });
  const search = $('ledq', HTMLInputElement);
  search.oninput = () => {
    choice.search = search.value;
    choice.all = false;
    drawRows();
  };
  $('ledall').onclick = () => {
    choice.all = true;
    drawRows();
    // The button is gone. The focus goes to the first new row.
    $('ledger')
      .querySelector<HTMLElement>(`details:nth-child(${FEW + 1}) summary`)
      ?.focus({ preventScroll: true });
  };
}
