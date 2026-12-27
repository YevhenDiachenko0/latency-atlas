import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import { city, EDGES, LIVE, MED, route } from '../model/routes.ts';
import { esc, fmt, ico, pre, rough, tm, up } from './format.ts';
import { bits, bwOf, cityName, proof, rate } from './links.ts';
import { cites, FX, srcs } from './sources.ts';

// ---------- the table of times, the radio links, all links
export const HUB = [
  'nyc',
  'chi',
  'tor',
  'sao',
  'lon',
  'ams',
  'fra',
  'zrh',
  'mil',
  'dxb',
  'bom',
  'sin',
  'hkg',
  'sha',
  'tyo',
  'syd',
];
export function gridRows(sc) {
  // the table of times for one kind of weather
  const v = HUB.map((a) => HUB.map((b) => (a === b ? null : route(a, b, sc).ms))),
    cell = (a, b, ms) => {
      const k = {};
      const r = route(a, b, sc);
      r.legs.forEach((l) => (k[l.m] = (k[l.m] || 0) + l.ms));
      const m = Object.entries(k).sort((p, q) => q[1] - p[1])[0][0];
      return `<td><button type="button" class="${r.est ? 'est' : ''}" data-p="${a}-${b}" style="--c:${MED[m].c}" aria-label="${city[a].n} to ${city[b].n}, ${tm(r)}">${r.lim && !rough(r) ? '&lt;' + (ms < 9.95 ? (Math.ceil(ms * 10 - 1e-4) / 10).toFixed(1) : Math.ceil(ms - 1e-4)) : ms < 9.95 ? ms.toFixed(1) : Math.round(ms)}</button></td>`;
    };
  return `<thead><tr><th class="name">From (rows)<br>To (columns)</th>${HUB.map((b) => `<th scope="col"><span>${esc(city[b].n)}</span></th>`).join('')}</tr></thead><tbody>${HUB.map((a, i) => `<tr><th scope="row" class="name">${esc(city[a].n)}</th>${HUB.map((b, j) => (a === b ? '<td class="no"></td>' : cell(a, b, v[i][j]))).join('')}</tr>`).join('')}</tbody>`;
}
export function airRows() {
  const live = EDGES.filter((E) => E.m !== 'fib' || E.hy).map((E) => ({
      k: E.hy ? 'hy' : E.m,
      a: E.a,
      b: E.b,
      r: E,
      ms: E.ms,
      op: E.op,
      st: E.st || 'live',
      one: E.one,
    })),
    more = (DATA.air || []).map((q) => ({ ...q, st: q.st || 'live' }));
  return [...live, ...more];
}
export const AIR_TABS = {
  mw: 'Microwave',
  hf: 'Shortwave',
  hy: 'Radio and cable',
  metro: 'Short links',
  seen: 'Tests and claims',
  off: 'Planned or gone',
  none: 'No radio link found',
};
export const airKind = (q) =>
  q.k === 'none' ? 'none' : q.st === 'seen' ? 'seen' : q.st === 'live' || q.st === 'old' ? q.k : 'off';
export const airName = (q) => q.name || `${city[q.a].n} to ${city[q.b].n}`;
export const airFrom = (q) => {
  const F = facts();
  if (!F) return '';
  if (q.f) return cites(F.air[q.f]);
  const o = F.links[q.r.key];
  return o ? cites([...new Set([...o.s, ...(o.t?.s || [])])].slice(0, 4)) : srcs(q.r.src);
};
const airTime = (p) =>
  p.ms || ((n) => (n ? (/µs/.test(p.t) ? n / 1000 : n) : 1e3))(parseFloat((String(p.t).match(/\d+(\.\d+)?/) || [])[0])); // some times are only text
export const airOrder = (l) => l.sort((p, q) => (p.st === 'old') - (q.st === 'old') || airTime(p) - airTime(q));
export const airRow = (q) =>
  `<li>${ico(q.k === 'none' ? 'web' : q.k === 'hy' ? 'cable' : q.k === 'hf' ? 'wave' : 'tower', MED[q.k === 'hf' ? 'hf' : q.k === 'hy' ? 'fib' : q.k === 'none' ? 'light' : 'mw'].c)}${q.a ? `<div><button type="button" data-p="${q.a}-${q.b}">${esc(airName(q))}</button></div>` : `<b>${esc(airName(q))}</b>`}<span class="v">${q.r ? pre(q.r) + fmt(up(q.r)) : q.t ? esc(q.t) : ''}</span><p>${((l) => (l ? `<em>${l}</em> ` : ''))({ planned: 'Planned.', gone: q.lab || 'No longer listed.', never: 'Not found in service.', old: `Old time, ${q.y}.` }[q.st] || (q.y ? esc(q.y) + '.' : ''))}${esc((q.op || '').replace(/([^.])$/, '$1.'))}${q.one ? ' One direction only.' : ''}${q.r?.est ? ' No operator publishes a time, so we calculated it.' : ''} <span class="from">${airFrom(q)}</span></p></li>`;
const tier = (id) => city[id]?.tier || 3;
export const linkRank = {
  top: (p, r) => tier(p.a) + tier(p.b) - tier(r.a) - tier(r.b) || p.ms - r.ms,
  name: (p, r) => cityName(p.a).localeCompare(cityName(r.a)) || cityName(p.b).localeCompare(cityName(r.b)),
  ms: (p, r) => p.ms - r.ms,
  bw: (p, r) => bits(r) - bits(p),
};
export const KIND = (E) => (E.hy ? 'hy' : E.m);
const INK = { mw: '#b3154a', hf: '#8f3c05', fib: '#0a5c93', hy: '#0a5c93' };
export function linkRow(E) {
  const f = FX(E);
  return `<details data-i="${E.i}"><summary>${ico(KIND(E) === 'hf' ? 'wave' : KIND(E) === 'mw' ? 'tower' : 'cable', INK[KIND(E)])}<b>${esc(cityName(E.a))} to ${esc(cityName(E.b))}</b><span class="ms"><i>${pre(E).trim()}</i> <span>${fmt(up(E))}</span></span><span class="pf ${proof(E).split(' ')[0].toLowerCase()}">${proof(E)}</span><span class="sy">${esc(f?.n || (E.op || MED[E.m].n).split(/[.,;]/)[0])}</span><span class="bw${rate(E) ? '' : ' no'}">${rate(E) ? `${rate(E)}<small>${bwOf(E)}</small>` : 'not published'}</span></summary></details>`;
}
export function linkSay() {
  // what the list holds, in one paragraph
  return `The map uses ${LIVE.length} links between cities. Open one to see its path, sources and other known times. Under each bandwidth you see what it’s for, such as one customer or a whole cable. Short links and some radio links aren’t here, because our routes don’t use them.`;
}
