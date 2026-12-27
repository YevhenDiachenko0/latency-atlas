import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import { AIR, GLASS } from '../model/geometry.ts';
import { city, DETOUR } from '../model/routes.ts';
import { esc, fmt, kmf, kmq, month, rough } from './format.ts';
import { cites, FX, srcs, stop } from './sources.ts';

// ---------- how a time is known
export const proof = (E) =>
  E.est ? 'Calculated' : E.ord ? 'Ordinary network' : E.qt ? 'Rough figure' : E.lim ? 'Upper limit' : 'Published';
function sumOf(E) {
  // the calculation behind a time that nobody publishes
  const v = E.m === 'fib' ? GLASS : AIR,
    end = `÷ ${v.toFixed(1)} km per ms = ${fmt(E.ms)}`;
  if (E.m !== 'fib')
    return E.k
      ? `${kmq(E.geo)} km from tower to tower × ${E.k} for the small bends in between ${end}`
      : `${kmq(E.geo)} km straight × ${DETOUR[E.m]} ${E.m === 'mw' ? 'for the bends in the line of towers' : 'for the way up to the ionosphere and down'} ${end}`;
  if (E.cab)
    return `${E.land ? '(' : ''}${kmq(E.cab)} km of ${E.sea > 0.5 ? 'sea ' : ''}cable, its published length${E.land ? `, + ${kmq(E.land)} km on land × ${DETOUR.land})` : ','} ${end}`;
  if (E.cabms)
    return `(${E.cabms} ms for the sea cable, as its owner publishes it, × ${v.toFixed(1)} km per ms${E.land ? ` + ${kmq(E.land)} km on land × ${DETOUR.land}` : ''}) ${end}`;
  if (E.k) return `${kmq(E.geo)} km along the drawn path × ${E.k} for the detour ${end}`;
  const s = E.geo * (E.sea || 0),
    l = E.geo - s,
    part = [
      s > 0.5 && `${kmq(s)} km at sea × ${DETOUR.sea}`,
      l > 0.5 && `${kmq(l)} km on land × ${DETOUR.land}`,
    ].filter(Boolean);
  return `${part.length > 1 ? `(${part.join(' + ')})` : part[0]} ${end}`;
}
const fits = (v, E) => Math.abs(v - E.ms) <= Math.max(0.012, E.ms * 0.01);
const TRIP = /round.?trip|RTT|RTD|RT Delay|two-way|there and back/i;
const better = (E) => {
  const f = FX(E),
    t = f?.t;
  return !E.est && !t?.n && t?.ms && !fits(t.ms, E) ? (f.c || []).find((q) => fits(q[0], E)) : null;
}; // the cross-check that really gives the number shown, when the main quote gives another one
const asPrinted = (t) =>
  t.p
    ? `“${esc(t.p.replace(/[“”"]/g, ''))}”${t.x ? ` (${esc(t.x)})` : /^(?!.*round.trip).*RT[DT]\b/i.test(t.p) && !/there and back/.test(t.e || '') ? ' (there and back)' : ''}`
    : esc(t.x || '');
const twoWay = (t) => !/one.?way/i.test(t.p + (t.x || '')) && TRIP.test(t.p + (t.x || '')); // the words that the source prints, and our remark; is it a time for there and back?
export function timeOf(E) {
  // how the time of one link is known, with its source
  const f = FX(E),
    t = f?.t,
    say = t && (t.p || t.x) ? ` ${asPrinted(t)}${t.e ? ', ' + esc(t.e) : ''}${t.d ? ', ' + month(t.d) : ''}` : '',
    by = t?.s?.length ? cites(t.s) : srcs(E.src);
  if (E.est) return `Calculated, because no operator publishes an exact time: ${sumOf(E)}.`;
  const kind = {
    'Ordinary network': 'Measured on an ordinary network',
    'Rough figure': 'Rough figure',
    'Upper limit': `The operator ${/^\d{4}/.exec(t?.d || '')?.[0] < '2025' ? 'gave' : 'gives'} only an upper limit`,
    Published: 'Published',
  }[proof(E)];
  if (t?.n) return `${kind}: ${stop(esc(t.n))} ${by}`;
  const q = better(E);
  if (q) return `${kind}: ${stop(esc(q[1]))} That’s ${fmt(E.ms)} one way. ${cites([q[2]])}`;
  return `${kind}${say ? ':' + say : ''}.${t?.ms && twoWay(t) && fits(t.ms, E) ? ` Half of that is ${t.ms < 0.995 ? fmt(t.ms) : +t.ms.toFixed(3) + ' ms'} one way.` : ''} ${by}`;
}
const unitOf = { 'kbit/s': 1e3, 'Mbit/s': 1e6, 'Gbit/s': 1e9, 'Tbit/s': 1e12 };
export const bits = (E) => {
  const b = FX(E)?.b;
  return b?.v ? b.v * (unitOf[b.u] || 0) : 0;
};
export const bwOf = (E) => {
  const o = FX(E)?.b?.o || '';
  return /another company/.test(o)
    ? 'another company’s line'
    : /another cable/.test(o)
      ? 'another cable'
      : /possible cable/.test(o)
        ? 'one possible cable'
        : /whole network/.test(o)
          ? 'one network'
          : /whole cable/.test(o)
            ? 'whole cable'
            : /pair/.test(o)
              ? 'one fiber pair'
              : /wavelength|one channel/.test(o)
                ? 'one color of light'
                : /radio channel/.test(o)
                  ? 'one radio channel'
                  : /service|customer/.test(o)
                    ? 'one customer'
                    : /one line/.test(o)
                      ? 'one line'
                      : /backbone/.test(o)
                        ? 'one carrier'
                        : /one fib(re|er)/.test(o)
                          ? 'one fiber'
                          : /branch/.test(o)
                            ? 'one branch'
                            : /section/.test(o)
                              ? 'one section'
                              : /routes/.test(o)
                                ? 'one of two routes'
                                : '';
};
export const rate = (E) => {
  const b = FX(E)?.b;
  return b?.v ? `${b.v.toLocaleString('en-GB')} ${b.u}` : '';
};
function others(E, f) {
  // other known times for the same link: the words lead to the source
  const q = better(E),
    L = [
      ...(f.c || []).filter((x) => x !== q),
      ...(q ? [[f.t.ms, `${asPrinted(f.t)}${f.t.e ? ', ' + esc(f.t.e) : ''}`, f.t.s?.[0], 1]] : []),
    ];
  if (!L.length) return '';
  return `<ul class="oth" aria-label="Other known times, one way">${L.map(([ms, w, i, safe]) => {
    const t = stop(safe ? w : esc(w)),
      s = facts()?.src[i],
      who = /^“/.test(t) ? t : /^[^,]{3,60}(?=,)/.exec(t)?.[0] || t.replace(/\.$/, '');
    return `<li><b>${fmt(ms)}</b><span>${s ? `<a href="${esc(s[1])}" target="_blank" rel="noopener" title="${esc(s[0])}">${who}</a>${t.slice(who.length)}` : t}</span></li>`;
  }).join('')}</ul>`;
}
export const mixed = (E) => (E?.hy > 1 ? 'Probably part radio, part cable' : 'Part radio, part cable');
export function prov(E, fold) {
  // the four questions about one link: what carries it, how the time is known, how much fits through, what others measured
  const f = FX(E);
  if (!f) return `<dl class="prov"><div><dt>Time</dt><dd>${timeOf(E)}</dd></div></dl>`;
  const row = (h, v) => (v ? `<div><dt>${h}</dt><dd>${v}</dd></div>` : '');
  return `<dl class="prov">${row('Time', timeOf(E))}${row('Path', `${stop(esc(f.r || ''))}${f.l ? ' ' + esc(f.l) : f.km ? ` Length ${kmf(f.km)} km.` : ''}${f.y ? ` In service since ${esc(f.y)}.` : ''} ${cites(f.s)}`)}${row(
    'Bandwidth',
    f.b &&
      `${
        f.b.v
          ? `<b>${rate(E)}</b>${
              f.b.o
                ? ', ' +
                  esc(
                    f.b.o
                      .replace(/lit\b/, 'in use')
                      .replace(/^(service on sale|one customer)(?=,|$)/, 'for one customer')
                      .replace(/^service on sale until/, 'for one customer, sold until')
                      .replace('service on sale', 'line for one customer')
                      .replace(/^radio channel/, 'one radio channel')
                      .replace(/^one wavelength/, 'one color of light')
                      .replace(/, first design$/, ', as first designed')
                      .replace(
                        /^(.+), design$/,
                        (m, w) => `design capacity of ${/^(whole|Karachi)/.test(w) ? 'the ' : ''}${w}`,
                      ),
                  )
                : ''
            }. `
          : ''
      }${stop(esc(f.b.x || ''))} ${cites(f.b.s)}`,
  )}${(fold ? (h, v, n) => (v ? `<details class="chk"><summary>${n > 1 ? n + ' other known times' : 'Another known time'}</summary>${v}</details>` : '') : row)('Other times', others(E, f), (f.c || []).length)}</dl>`;
}
// ---------- names and words for a route
export function lead(b, g, v) {
  // "at least" only when the radio figure is an upper limit and the cable figure is exact
  const d = v < 9.995 ? 100 : 10;
  return rough(b) || rough(g) || g.lim
    ? (g.lim && !rough(g) && !b.lim ? 'up to ' : 'about ') + (v < 1 ? fmt(v) : v.toFixed(1) + ' ms')
    : b.lim
      ? 'at least ' + fmt(Math.floor(v * d + 1e-6) / d)
      : fmt(v);
}
export const byWay = (r) =>
  r.legs.some((l) => l.E.hy)
    ? (r.legs.some((l) => l.m !== 'fib' || l.E.hy === 1) ? '' : 'probably ') + 'part radio, part cable'
    : r.legs
        .map((l) => ({ mw: 'microwave', hf: 'shortwave', fib: 'cable' })[l.m])
        .filter((v, i, z) => v !== z[i - 1])
        .join(', then ');
export const cityName = (id) => city[id]?.n || DATA.nodes[id][2];
export function path(r) {
  // the way in words: cable to Seattle, then towers to New York
  const g = [];
  for (const l of r.legs) {
    const k = l.E.hy
        ? l.E.hy > 1
          ? 'what’s probably a mix of radio and cable'
          : 'a mix of radio and cable'
        : { mw: 'towers', hf: 'shortwave', fib: 'cable' }[l.m],
      z = g[g.length - 1];
    z && z[0] === k ? (z[1] = l.to) : g.push([k, l.to]);
  }
  return g.length === 1
    ? { towers: 'by microwave towers', shortwave: 'by shortwave radio', cable: 'by cable' }[g[0][0]] || 'by ' + g[0][0]
    : 'by ' + g.map(([k, to]) => `${k} to ${esc(cityName(to))}`).join(', then ');
}
