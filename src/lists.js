// Turns links into words and rows: times with their label, sources, calculations, and the rows of the three lists.
// The page draws with these functions, and the build uses the same ones to write the lists and the extra pages, so both always agree.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = ms => { ms += 1e-7; return ms < .995 ? [Math.round(ms * 1000).toString(), 'µs'] : [ms < 9.995 ? ms.toFixed(2) : ms.toFixed(1), 'ms']; };
const fmt = ms => num(ms).join(' ');
const kmf = d => d < 10 ? d.toFixed(1) : Math.round(d).toLocaleString('en-GB');
const rough = r => r.est || r.qt || r.ord || r.sum, pre = r => rough(r) ? 'about ' : r.lim ? 'under ' : '', up = r => { const d = r.ms < .995 ? 1000 : r.ms < 9.995 ? 100 : 10; return r.lim && !rough(r) ? Math.ceil(r.ms * d - 1e-4) / d : r.ms; }, tm = r => pre(r) + fmt(up(r));
const HY = 'repeating-linear-gradient(90deg,#8fd3ff 0 9px,#ff5c8a 9px 14px)';
const ico = (id, c) => `<svg class="i" style="color:${c || 'currentColor'}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const MI = { mw: 'tower', hf: 'wave', fib: 'cable', sat: 'sat', light: 'ray' };

// ---------- sources
const short = t => { // a long source name, cut to its first part and its year; the whole name stays in the tooltip and in the list of all sources
  let s = t.replace(/\s*\([^)]*\)/g, '').replace(/^RIPE Atlas,? public (ping|traceroute) measurement (\d+).*$/, 'RIPE Atlas, measurement $2').replace(/, (?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{1,2}(?: (?:to|and) \d{1,2})?,)? ((?:19|20)\d\d)$/, ', $1'); if (s.length <= 54) return s;
  const y = /,? ((?:19|20)\d\d)$/.exec(s), b = y ? s.slice(0, y.index) : s, cut = Math.max(...[...b.slice(0, 50).matchAll(/[,:]/g)].map(m => m.index), 0); return (b.length <= 50 ? b : cut > 16 ? b.slice(0, cut) : b.slice(0, 48).replace(/\s+\S*$/, '') + '…') + (y ? ', ' + y[1] : '');
}, ref = (t, u, s = short(t)) => { return `<a href="${esc(u)}" target="_blank" rel="noopener"${s === t ? '' : ` title="${esc(t)}"`}>${esc(s)}</a>`; };
const srcOf = s => { const [, m, p] = /^ripe:(\d+)(?::(\d+))?$/.exec(s) || []; return DATA.src[s] || (m ? [`RIPE Atlas, public ping measurement ${m}${p ? `, probe ${p}` : ''}, December 2026`, `https://atlas.ripe.net/measurements/${m}/${p ? `results?search=${p}` : ''}`] : null); }; // ripe:123:45 is one public measurement and the probe that sent the pings
const srcs = k => [].concat(k || []).map(srcOf).filter(Boolean).map(s => ref(...s)).join(', ');
const FX = E => window.FACTS?.links[E.key], cites = ids => (ids || []).map(i => FACTS.src[i]).map(([t, u, d, s]) => ref(t, u, s && s + ((/\b(19|20)\d\d\b/.exec(d || '') || [])[0] || '').replace(/^/, ', ').replace(/^, $/, ''))).join(', '), stop = t => t && t.replace(/([^.!?”])$/, '$1.');
const allSrc = () => { const m = new Map(); for (const [t, u] of [...(window.FACTS?.src || []), ...Object.values(DATA.src), ...[...new Set(Object.values(DATA.net).map(v => v[1]).filter(s => !DATA.src[s]))].map(srcOf).filter(Boolean)]) if (!m.has(u)) m.set(u, t); return m; }; // every source of the page once, by address

// ---------- how a time is known
const proof = E => E.est ? 'Calculated' : E.ord ? 'Ordinary network' : E.qt ? 'Rough figure' : E.lim ? 'Upper limit' : 'Published';
const kmq = d => d < 1000 ? String(+d.toFixed(1)) : kmf(d); // short lengths with one decimal, so that the printed sum gives the printed time
function sumOf(E) { // the calculation behind a time that nobody publishes
  const v = E.m === 'fib' ? GLASS : AIR, end = `÷ ${v.toFixed(1)} km per ms = ${fmt(E.ms)}`; if (E.m !== 'fib') return E.k ? `${kmq(E.geo)} km from tower to tower × ${E.k} for the small bends in between ${end}` : `${kmq(E.geo)} km straight × ${DETOUR[E.m]} ${E.m === 'mw' ? 'for the bends in the line of towers' : 'for the way up to the ionosphere and down'} ${end}`;
  if (E.cab) return `${E.land ? '(' : ''}${kmq(E.cab)} km of ${E.sea > .5 ? 'sea ' : ''}cable, its published length${E.land ? `, + ${kmq(E.land)} km on land × ${DETOUR.land})` : ','} ${end}`; if (E.cabms) return `(${E.cabms} ms for the sea cable, as its owner publishes it, × ${v.toFixed(1)} km per ms${E.land ? ` + ${kmq(E.land)} km on land × ${DETOUR.land}` : ''}) ${end}`; if (E.k) return `${kmq(E.geo)} km along the drawn path × ${E.k} for the detour ${end}`;
  const s = E.geo * (E.sea || 0), l = E.geo - s, part = [s > .5 && `${kmq(s)} km at sea × ${DETOUR.sea}`, l > .5 && `${kmq(l)} km on land × ${DETOUR.land}`].filter(Boolean); return `${part.length > 1 ? `(${part.join(' + ')})` : part[0]} ${end}`;
}
const month = d => { const m = /^(\d{4})-(\d\d)/.exec(d || ''); return m ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m[2] - 1] + ' ' + m[1] : d || ''; };
const fits = (v, E) => Math.abs(v - E.ms) <= Math.max(.012, E.ms * .01), TRIP = /round.?trip|RTT|RTD|RT Delay|two-way|there and back/i;
const better = E => { const f = FX(E), t = f?.t; return !E.est && !t?.n && t?.ms && !fits(t.ms, E) ? (f.c || []).find(q => fits(q[0], E)) : null; }; // the cross-check that really gives the number shown, when the main quote gives another one
const asPrinted = t => t.p ? `“${esc(t.p.replace(/[“”"]/g, ''))}”${t.x ? ` (${esc(t.x)})` : /^(?!.*round.trip).*RT[DT]\b/i.test(t.p) && !/there and back/.test(t.e || '') ? ' (there and back)' : ''}` : esc(t.x || ''), twoWay = t => !/one.?way/i.test(t.p + (t.x || '')) && TRIP.test(t.p + (t.x || '')); // the words that the source prints, and our remark; is it a time for there and back?
function timeOf(E) { // how the time of one link is known, with its source
  const f = FX(E), t = f?.t, say = t && (t.p || t.x) ? ` ${asPrinted(t)}${t.e ? ', ' + esc(t.e) : ''}${t.d ? ', ' + month(t.d) : ''}` : '', by = t?.s?.length ? cites(t.s) : srcs(E.src);
  if (E.est) return `Calculated, because no operator publishes an exact time: ${sumOf(E)}.`;
  const kind = { 'Ordinary network': 'Measured on an ordinary network', 'Rough figure': 'Rough figure', 'Upper limit': `The operator ${/^\d{4}/.exec(t?.d || '')?.[0] < '2025' ? 'gave' : 'gives'} only an upper limit`, Published: 'Published' }[proof(E)]; if (t?.n) return `${kind}: ${stop(esc(t.n))} ${by}`;
  const q = better(E); if (q) return `${kind}: ${stop(esc(q[1]))} That’s ${fmt(E.ms)} one way. ${cites([q[2]])}`;
  return `${kind}${say ? ':' + say : ''}.${t?.ms && twoWay(t) && fits(t.ms, E) ? ` Half of that is ${t.ms < .995 ? fmt(t.ms) : +t.ms.toFixed(3) + ' ms'} one way.` : ''} ${by}`;
}
const unitOf = { 'kbit/s': 1e3, 'Mbit/s': 1e6, 'Gbit/s': 1e9, 'Tbit/s': 1e12 }, bits = E => { const b = FX(E)?.b; return b?.v ? b.v * (unitOf[b.u] || 0) : 0; }, bwOf = E => { const o = FX(E)?.b?.o || ''; return /another company/.test(o) ? 'another company’s line' : /another cable/.test(o) ? 'another cable' : /possible cable/.test(o) ? 'one possible cable' : /whole network/.test(o) ? 'one network' : /whole .*cable/.test(o) ? 'whole cable' : /possible line/.test(o) ? 'one possible line' : /pair/.test(o) ? 'one fiber pair' : /wavelength|one channel/.test(o) ? 'one color of light' : /radio channel/.test(o) ? 'one radio channel' : /service|customer/.test(o) ? 'one customer' : /one line/.test(o) ? 'one line' : /backbone/.test(o) ? 'one carrier' : /one fib(re|er)/.test(o) ? 'one fiber' : /branch/.test(o) ? 'one branch' : /section/.test(o) ? 'one section' : /routes/.test(o) ? 'one of two routes' : ''; }, rate = E => { const b = FX(E)?.b; return b?.v ? `${b.v.toLocaleString('en-GB')} ${b.u}` : ''; };
function others(E, f) { // other known times for the same link: the words lead to the source
  const q = better(E), L = [...(f.c || []).filter(x => x !== q), ...(q ? [[f.t.ms, `${asPrinted(f.t)}${f.t.e ? ', ' + esc(f.t.e) : ''}`, f.t.s?.[0], 1]] : [])]; if (!L.length) return '';
  return `<ul class="oth" aria-label="Other known times, one way">${L.map(([ms, w, i, safe]) => { const t = stop(safe ? w : esc(w)), s = FACTS.src[i], who = /^“/.test(t) ? t : /^[^,]{3,60}(?=,)/.exec(t)?.[0] || t.replace(/\.$/, ''); return `<li><b>${fmt(ms)}</b><span>${s ? `<a href="${esc(s[1])}" target="_blank" rel="noopener" title="${esc(s[0])}">${who}</a>${t.slice(who.length)}` : t}</span></li>`; }).join('')}</ul>`;
}
const mixed = E => E?.hy > 1 ? 'Probably part radio, part cable' : 'Part radio, part cable';
function prov(E, fold) { // the four questions about one link: what carries it, how the time is known, how much fits through, what others measured
  const f = FX(E); if (!f) return `<dl class="prov"><div><dt>Time</dt><dd>${timeOf(E)}</dd></div></dl>`; const row = (h, v) => v ? `<div><dt>${h}</dt><dd>${v}</dd></div>` : '';
  return `<dl class="prov">${row('Time', timeOf(E))}${row('Path', `${stop(esc(f.r || ''))}${f.l ? ' ' + esc(f.l) : f.km ? ` Length ${kmf(f.km)} km.` : ''}${f.y ? ` In service since ${esc(f.y)}.` : ''} ${cites(f.s)}`)}${row('Bandwidth', f.b && `${f.b.v ? `<b>${rate(E)}</b>${f.b.o ? ', ' + esc(f.b.o.replace(/lit\b/, 'in use').replace(/^(service on sale|one customer)(?=,|$)/, 'for one customer').replace(/^service on sale until/, 'for one customer, sold until').replace('service on sale', 'line for one customer').replace(/^radio channel/, 'one radio channel').replace(/^one wavelength/, 'one color of light').replace(/, first design$/, ', as first designed').replace(/^(.+), design$/, (m, w) => `design capacity of ${/^(whole|Karachi)/.test(w) ? 'the ' : ''}${w}`)) : ''}. ` : ''}${stop(esc(f.b.x || ''))} ${cites(f.b.s)}`)}${(fold ? (h, v, n) => v ? `<details class="chk"><summary>${n > 1 ? n + ' other known times' : 'Another known time'}</summary>${v}</details>` : '' : row)('Other times', others(E, f), (f.c || []).length)}</dl>`;
}

// ---------- names and words for a route
function lead(b, g, v) { // "at least" only when the radio figure is an upper limit and the cable figure is exact
  const d = v < 9.995 ? 100 : 10; return rough(b) || rough(g) || g.lim ? (g.lim && !rough(g) && !b.lim ? 'up to ' : 'about ') + (v < 1 ? fmt(v) : v.toFixed(1) + ' ms') : b.lim ? 'at least ' + fmt(Math.floor(v * d + 1e-6) / d) : fmt(v);
}
const byWay = r => r.legs.some(l => l.E.hy) ? (r.legs.some(l => l.m !== 'fib' || l.E.hy === 1) ? '' : 'probably ') + 'part radio, part cable' : r.legs.map(l => ({ mw: 'microwave', hf: 'shortwave', fib: 'cable' })[l.m]).filter((v, i, z) => v !== z[i - 1]).join(', then ');
const cityName = id => city[id]?.n || DATA.nodes[id][2];
function path(r) { // the way in words: cable to Seattle, then towers to New York
  const g = []; for (const l of r.legs) { const k = l.E.hy ? l.E.hy > 1 ? 'what’s probably a mix of radio and cable' : 'a mix of radio and cable' : { mw: 'towers', hf: 'shortwave', fib: 'cable' }[l.m], z = g[g.length - 1]; z && z[0] === k ? z[1] = l.to : g.push([k, l.to]); }
  return g.length === 1 ? { towers: 'by microwave towers', shortwave: 'by shortwave radio', cable: 'by cable' }[g[0][0]] || 'by ' + g[0][0] : 'by ' + g.map(([k, to]) => `${k} to ${esc(cityName(to))}`).join(', then ');
}

// ---------- the table of times, the radio links, all links
const HUB = ['nyc', 'chi', 'tor', 'sao', 'lon', 'ams', 'fra', 'zrh', 'mil', 'dxb', 'bom', 'sin', 'hkg', 'sha', 'tyo', 'syd'];
function gridRows(sc) { // the table of times for one kind of weather
  const v = HUB.map(a => HUB.map(b => a === b ? null : route(a, b, sc).ms)), cell = (a, b, ms) => { const k = {}; const r = route(a, b, sc); r.legs.forEach(l => k[l.m] = (k[l.m] || 0) + l.ms); const m = Object.entries(k).sort((p, q) => q[1] - p[1])[0][0]; return `<td><button type="button" class="${r.est ? 'est' : ''}" data-p="${a}-${b}" style="--c:${MED[m].c}" aria-label="${city[a].n} to ${city[b].n}, ${tm(r)}">${r.lim && !rough(r) ? '&lt;' + (ms < 9.95 ? (Math.ceil(ms * 10 - 1e-4) / 10).toFixed(1) : Math.ceil(ms - 1e-4)) : ms < 9.95 ? ms.toFixed(1) : Math.round(ms)}</button></td>`; };
  return `<thead><tr><th class="name">From (rows)<br>To (columns)</th>${HUB.map(b => `<th scope="col"><span>${esc(city[b].n)}</span></th>`).join('')}</tr></thead><tbody>${HUB.map((a, i) => `<tr><th scope="row" class="name">${esc(city[a].n)}</th>${HUB.map((b, j) => a === b ? '<td class="no"></td>' : cell(a, b, v[i][j])).join('')}</tr>`).join('')}</tbody>`;
}
function airRows() {
  const live = EDGES.filter(E => E.m !== 'fib' || E.hy).map(E => ({ k: E.hy ? 'hy' : E.m, a: E.a, b: E.b, r: E, ms: E.ms, op: E.op, st: E.st || 'live', one: E.one })), more = (DATA.air || []).map(q => ({ ...q, st: q.st || 'live' }));
  return [...live, ...more];
}
const AIR_TABS = { mw: 'Microwave', hf: 'Shortwave', hy: 'Radio and cable', metro: 'Short links', seen: 'Tests and claims', off: 'Planned or gone', none: 'No radio link found' },
  airKind = q => q.k === 'none' ? 'none' : q.st === 'seen' ? 'seen' : q.st === 'live' || q.st === 'old' ? q.k : 'off',
  airName = q => q.name || `${city[q.a].n} to ${city[q.b].n}`,
  airFrom = q => { const F = window.FACTS; if (!F) return ''; if (q.f) return cites(F.air[q.f]); const o = F.links[q.r.key]; return o ? cites([...new Set([...o.s, ...(o.t?.s || [])])].slice(0, 4)) : srcs(q.r.src); };
const airTime = p => p.ms || (n => n ? /µs/.test(p.t) ? n / 1000 : n : 1e3)(parseFloat((String(p.t).match(/\d+(\.\d+)?/) || [])[0])); // some times are only text
const airOrder = l => l.sort((p, q) => (p.st === 'old') - (q.st === 'old') || airTime(p) - airTime(q));
const airRow = q => `<li>${ico(q.k === 'none' ? 'web' : q.k === 'hy' ? 'cable' : q.k === 'hf' ? 'wave' : 'tower', MED[q.k === 'hf' ? 'hf' : q.k === 'hy' ? 'fib' : q.k === 'none' ? 'light' : 'mw'].c)}${q.a ? `<div><button type="button" data-p="${q.a}-${q.b}">${esc(airName(q))}</button></div>` : `<b>${esc(airName(q))}</b>`}<span class="v">${q.r ? pre(q.r) + fmt(up(q.r)) : q.t ? esc(q.t) : ''}</span><p>${(l => l ? `<em>${l}</em> ` : '')({ planned: 'Planned.', gone: q.lab || 'No longer listed.', never: 'Not found in service.', old: `Old time, ${q.y}.` }[q.st] || (q.y ? esc(q.y) + '.' : ''))}${esc((q.op || '').replace(/([^.])$/, '$1.'))}${q.one ? ' One direction only.' : ''}${q.r?.est ? ' No operator publishes a time, so we calculated it.' : ''} <span class="from">${airFrom(q)}</span></p></li>`;
const tier = id => city[id]?.tier || 3;
const linkRank = { top: (p, r) => tier(p.a) + tier(p.b) - tier(r.a) - tier(r.b) || p.ms - r.ms, name: (p, r) => cityName(p.a).localeCompare(cityName(r.a)) || cityName(p.b).localeCompare(cityName(r.b)), ms: (p, r) => p.ms - r.ms, bw: (p, r) => bits(r) - bits(p) };
const KIND = E => E.hy ? 'hy' : E.m, INK = { mw: '#b3154a', hf: '#8f3c05', fib: '#0a5c93', hy: '#0a5c93' };
function linkRow(E) { const f = FX(E); return `<details data-i="${E.i}"><summary>${ico(KIND(E) === 'hf' ? 'wave' : KIND(E) === 'mw' ? 'tower' : 'cable', INK[KIND(E)])}<b>${esc(cityName(E.a))} to ${esc(cityName(E.b))}</b><span class="ms"><i>${pre(E).trim()}</i> <span>${fmt(up(E))}</span></span><span class="pf ${proof(E).split(' ')[0].toLowerCase()}">${proof(E)}</span><span class="sy">${esc(f?.n || (E.op || MED[E.m].n).split(/[.,;]/)[0])}</span><span class="bw${rate(E) ? '' : ' no'}">${rate(E) ? `${rate(E)}<small>${bwOf(E)}</small>` : 'not published'}</span></summary></details>`;
}
function linkSay() { // what the list holds, in one paragraph
  return `The map uses ${LIVE.length} links between cities. Open one to see its path, sources and other known times. Under a bandwidth you see what it’s for, such as one customer or a whole cable. Short links and some radio links aren’t here, because our routes don’t use them.`;
}
