// Brings the times and the texts of research/ into the list of links.
// The rest of a link, such as its ends and its path on the map, is written into links.json by hand.
import type { LinkData } from '../../src/types.ts';
import { decide, type KnownTime, type Research, type TimeKind } from './research.ts';
import { american } from './words.ts';

/** All fields of a link in the order in which links.json has them. */
const FIELDS: (keyof LinkData)[] = [
  'id',
  'm',
  'a',
  'b',
  'stops',
  'ms',
  'back',
  'lim',
  'qt',
  'ord',
  'hy',
  'unsure',
  'one',
  'sea',
  'cab',
  'cabms',
  'land',
  'k',
  'hopN',
  'hrs',
  'op',
  'via',
];

/** The mark that a link gets for the kind of its time. A published time has none. */
const MARKS: Partial<Record<TimeKind, 'lim' | 'qt' | 'ord'>> = { limit: 'lim', quoted: 'qt', measured: 'ord' };

/** Puts the fields of a link in order. */
function inOrder(link: LinkData): LinkData {
  const unknown = Object.keys(link).filter((field) => !FIELDS.some((name) => name === field));
  if (unknown.length) throw new Error(`links.json: ${link.id} has unknown fields: ${unknown.join(', ')}`);
  // JSON.stringify writes the fields in the order of the list.
  return JSON.parse(JSON.stringify(link, FIELDS));
}

function withTime(link: LinkData, time: KnownTime | null): LinkData {
  const { ms: _ms, lim: _lim, qt: _qt, ord: _ord, ...rest } = link;
  if (!time) return rest;
  const mark = MARKS[time.kind];
  return { ...rest, ms: +time.one_way_ms.toFixed(4), ...(mark && { [mark]: 1 }) };
}

function timeInWords({ ms, lim, qt, ord }: LinkData): string {
  if (ms === undefined) return 'calculated';
  if (lim) return `under ${ms} ms`;
  if (qt) return `about ${ms} ms, a rough figure`;
  if (ord) return `about ${ms} ms, ordinary network`;
  return `${ms} ms, published`;
}

/** Returns the links with the times and texts of the research, and every change in words. */
export function mergeLinks(links: LinkData[], research: Research): { links: LinkData[]; changes: string[] } {
  const changes: string[] = [];
  const merged = links.map((link) => {
    const { id } = link;
    const record = research.links.get(id);
    if (!record) return inOrder(link);
    const next = withTime(link, decide(research, record, research.decisions.get(id)).time);
    const before = timeInWords(link);
    const after = timeInWords(next);
    if (before !== after) changes.push(`${id}: the time was ${before}. Now it's ${after}.`);

    const words = research.words.get(id);
    if (words) next.op = american(words.text) || undefined;
    if (next.op !== link.op) changes.push(`${id}: new text`);
    return inOrder(next);
  });
  return { links: merged, changes };
}

/** Writes the share at sea into each cable. Returns the links and every change in words. */
export function withShares(
  links: LinkData[],
  shares: Record<string, number>,
): { links: LinkData[]; changes: string[] } {
  const changes = links
    .filter(({ id, sea }) => sea !== shares[id])
    .map(({ id, sea }) => `${id}: the share at sea was ${sea ?? 'unknown'}. Now it's ${shares[id] ?? 'unknown'}.`);
  return { links: links.map((link) => inOrder({ ...link, sea: shares[link.id] })), changes };
}
