// What a city trades and where its exchanges keep their computers, with the sources.
import { city } from '../../src/model/routes.ts';
import { escapeHtml } from '../../src/text/format.ts';
import { linksByNumber } from '../../src/text/sources.ts';
import type { City } from '../../src/types.ts';
import { sources } from './data.ts';
import { once } from './frame.ts';

function hoursOf({ says, open, close, lunch }: City): string {
  if (says) return says;
  if (!open) return '';
  return lunch ? `${open} to ${lunch[0]} and ${lunch[1]} to ${close}` : `${open} to ${close}`;
}

function trading(c: City, told: Set<string>): string {
  if (!c.mk) return '';
  const hours = hoursOf(c);
  let more = '';
  if (c.more && !told.has(c.more)) {
    told.add(c.more);
    more = ` ${escapeHtml(c.more)}`;
  }
  return `<p>${escapeHtml(c.mk)}${hours ? `: ${escapeHtml(hours)}, local time` : ''}.${more}</p>`;
}

/** The market of one city. Some cities share a remark about their hours. `told` holds those that the page already has. */
export function market(id: string, told = new Set<string>()): string {
  const c = city[id];
  const name = escapeHtml(c.n);
  const exchanges = c.dc.map(([exchange, place]) => `<li><b>${escapeHtml(exchange)}</b> ${escapeHtml(place)}</li>`);
  const from = sources.city[id] ?? [];
  const parts = [
    `<h3>${name}</h3>`,
    trading(c, told),
    exchanges.length ? `<ul class="dc">${exchanges.join('')}</ul>` : '',
    c.firms.length ? `<p><span>Some firms with an office here:</span> ${escapeHtml(c.firms.join(', '))}.</p>` : '',
    from.length
      ? `<details><summary>Sources for ${name}</summary><p>${linksByNumber(once(...from.map(([, ids]) => ids)))}</p></details>`
      : '',
  ];
  return `<section class="town">${parts.join('')}</section>`;
}
