// What a city trades and where its exchanges keep their computers, with the sources.
import { city } from '../../src/model/routes.ts';
import { esc } from '../../src/text/format.ts';
import { cites } from '../../src/text/sources.ts';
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
    more = ` ${esc(c.more)}`;
  }
  return `<p>${esc(c.mk)}${hours ? `: ${esc(hours)}, local time` : ''}.${more}</p>`;
}

/** The market of one city. Some cities share a remark about their hours. `told` holds those that the page already has. */
export function market(id: string, told = new Set<string>()): string {
  const c = city[id];
  const name = esc(c.n);
  const exchanges = c.dc.map(([exchange, place]) => `<li><b>${esc(exchange)}</b> ${esc(place)}</li>`);
  const from = sources.city[id] ?? [];
  const parts = [
    `<h3>${name}</h3>`,
    trading(c, told),
    exchanges.length ? `<ul class="dc">${exchanges.join('')}</ul>` : '',
    c.firms.length ? `<p><span>Some firms with an office here:</span> ${esc(c.firms.join(', '))}.</p>` : '',
    from.length
      ? `<details><summary>Sources for ${name}</summary><p>${cites(once(...from.map(([, ids]) => ids)))}</p></details>`
      : '',
  ];
  return `<section class="town">${parts.join('')}</section>`;
}
