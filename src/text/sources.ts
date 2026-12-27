import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import { esc } from './format.ts';

// ---------- sources
const short = (t) => {
  // a long source name, cut to its first part and its year; the whole name stays in the tooltip and in the list of all sources
  const s = t
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/^RIPE Atlas,? public (ping|traceroute) measurement (\d+).*$/, 'RIPE Atlas, measurement $2')
    .replace(
      /, (?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{1,2}(?: (?:to|and) \d{1,2})?,)? ((?:19|20)\d\d)$/,
      ', $1',
    );
  if (s.length <= 54) return s;
  const y = /,? ((?:19|20)\d\d)$/.exec(s),
    b = y ? s.slice(0, y.index) : s,
    cut = Math.max(...[...b.slice(0, 50).matchAll(/[,:]/g)].map((m) => m.index), 0);
  return (
    (b.length <= 50 ? b : cut > 16 ? b.slice(0, cut) : b.slice(0, 48).replace(/\s+\S*$/, '') + '…') +
    (y ? ', ' + y[1] : '')
  );
};
export const ref = (t, u, s = short(t)) => {
  return `<a href="${esc(u)}" target="_blank" rel="noopener"${s === t ? '' : ` title="${esc(t)}"`}>${esc(s)}</a>`;
};
export const srcOf = (s) => {
  const [, m, p] = /^ripe:(\d+)(?::(\d+))?$/.exec(s) || [];
  return (
    DATA.src[s] ||
    (m
      ? [
          `RIPE Atlas, public ping measurement ${m}${p ? `, probe ${p}` : ''}, December 2026`,
          `https://atlas.ripe.net/measurements/${m}/${p ? `results?search=${p}` : ''}`,
        ]
      : null)
  );
}; // ripe:123:45 is one public measurement and the probe that sent the pings
export const srcs = (k) =>
  []
    .concat(k || [])
    .map(srcOf)
    .filter(Boolean)
    .map((s) => ref(...s))
    .join(', ');
export const FX = (E) => facts()?.links[E.key];
export const cites = (ids) =>
  (ids || [])
    .map((i) => facts().src[i])
    .map(([t, u, d, s]) =>
      ref(t, u, s && s + ((/\b(19|20)\d\d\b/.exec(d || '') || [])[0] || '').replace(/^/, ', ').replace(/^, $/, '')),
    )
    .join(', ');
export const stop = (t) => t && t.replace(/([^.!?”])$/, '$1.');
export const allSrc = () => {
  const m = new Map();
  for (const [t, u] of [
    ...(facts()?.src || []),
    ...Object.values(DATA.src),
    ...[
      ...new Set(
        Object.values(DATA.net)
          .map((v) => v[1])
          .filter((s) => !DATA.src[s]),
      ),
    ]
      .map(srcOf)
      .filter(Boolean),
  ])
    if (!m.has(u)) m.set(u, t);
  return m;
}; // every source of the page once, by address
