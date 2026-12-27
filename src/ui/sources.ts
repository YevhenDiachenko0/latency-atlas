// The list of all links with their sources, one row each: search, kinds and order. What stands inside a row is written when it's opened.

import { otherNames as AKA } from '../data/other-names.ts';
import { allLinks, city, usedLinks } from '../model/routes.ts';
import { escapeHtml } from '../text/format.ts';
import { cityName, linkEvidence, proofLabel } from '../text/links.ts';
import { factsOf } from '../text/sources.ts';
import { LINK_ORDERS, type LinkKind, linkKind, linkListIntro, linkRow } from '../text/tables.ts';
import type { Link } from '../types.ts';
import { $, press } from './dom.ts';
import { searchText } from './picker.ts';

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
/** Rows that show at first. */
const FEW = 10;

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

/** Draws the list anew. */
export function drawLinkList(): void {
  const search: string[] = searchText(choice.search).split(' ').filter(Boolean);
  const order = choice.order === 'top' && search.length ? 'ms' : choice.order;
  const rows = usedLinks.filter((link) => matches(link, search)).sort(LINK_ORDERS[order]);
  const shown = choice.all ? rows : rows.slice(0, FEW);

  $('ledkind').innerHTML = Object.entries(KINDS)
    .map(([kind, name]) => {
      const count = kind === 'all' ? usedLinks.length : usedLinks.filter((link) => linkKind(link) === kind).length;
      return `<button type="button" data-k="${kind}" aria-pressed="${kind === choice.kind}">${name} ${count}</button>`;
    })
    .join('');
  for (const button of document.querySelectorAll<HTMLElement>('#ledhead [data-by]')) {
    press(button, button.dataset.by === order);
  }

  const part = shown.length < rows.length ? `${shown.length} of ` : '';
  const count = `${rows.length} link${rows.length === 1 ? '' : 's'}`;
  $('ledsum').textContent = rows.length ? `${part}${count}, ${ORDERS[order]}` : '';
  $('ledger').innerHTML =
    shown.map(linkRow).join('') || '<p class="none">Nothing found. Try a city, a cable name or a company.</p>';
  $('ledall').hidden = shown.length === rows.length;
  $('ledall').textContent = `Show all ${rows.length}`;
  $('ledsay').textContent = linkListIntro();
  for (const place of document.querySelectorAll<HTMLElement>('.kinds5 [data-n]')) {
    place.textContent = String(usedLinks.filter((link) => proofLabel(link) === place.dataset.n).length);
  }
}

/** Writes what stands inside a row, when it's opened for the first time. */
function fillRow(details: HTMLDetailsElement): void {
  const link = allLinks[Number(details.dataset.i)];
  const onMap = city[link.a] && city[link.b];
  const more = document.createElement('div');
  more.className = 'more';
  more.innerHTML = `${link.op ? `<p>${escapeHtml(link.op)}</p>` : ''}${linkEvidence(link)}<button type="button" class="see" data-p="${link.a}-${link.b}" ${onMap ? '' : 'hidden'}>Show on map</button>`;
  details.append(more);
}

const buttonAt = (event: Event): HTMLButtonElement | null =>
  event.target instanceof Element ? event.target.closest('button') : null;
const isKind = (name = ''): name is Kind => Object.hasOwn(KINDS, name);
const isOrder = (name = ''): name is Order => Object.hasOwn(ORDERS, name);

/** Connects the controls of the list. */
export function connectLinkList(): void {
  // The event "toggle" doesn't rise to the list. It can only be caught on its way down.
  $('ledger').addEventListener(
    'toggle',
    (event) => {
      const details = event.target;
      if (details instanceof HTMLDetailsElement && details.open && details.children.length === 1) fillRow(details);
    },
    true,
  );
  $('ledkind').onclick = (event) => {
    const kind = buttonAt(event)?.dataset.k;
    if (!isKind(kind)) return;
    choice.kind = kind;
    choice.all = false;
    drawLinkList();
    // The buttons are new, so the focus has to go to the same one again.
    document.querySelector<HTMLElement>(`#ledkind [data-k=${kind}]`)?.focus({ preventScroll: true });
  };
  $('ledhead').onclick = (event) => {
    const order = buttonAt(event)?.dataset.by;
    if (!isOrder(order)) return;
    choice.order = choice.order === order ? 'top' : order;
    drawLinkList();
  };
  const search = $('ledq', HTMLInputElement);
  search.oninput = () => {
    choice.search = search.value;
    choice.all = false;
    drawLinkList();
  };
  $('ledall').onclick = () => {
    choice.all = true;
    drawLinkList();
    // The button is gone. The focus goes to the first new row.
    $('ledger')
      .querySelector<HTMLElement>(`details:nth-child(${FEW + 1}) summary`)
      ?.focus({ preventScroll: true });
  };
}
