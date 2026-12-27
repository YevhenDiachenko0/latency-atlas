// Turns the link list in data.js into routes. All times are one way, in milliseconds.
const C = 299.792458, AIR = C / 1.0003, GLASS = C / 1.468, RE = 6371.0088;
const SCEN = {
  clear: { n: 'Clear sky', mw: 1, hf: 1 }, rain: { n: 'Heavy rain on the towers', mw: 0, hf: 1 },
  storm: { n: 'Solar storm', mw: 1, hf: 0 }, both: { n: 'Rain and solar storm', mw: 0, hf: 0 }
};
const MED = {
  mw: { n: 'Microwave towers', c: '#ff5c8a' }, hf: { n: 'Shortwave radio', c: '#ffb877' },
  fib: { n: 'Fiber-optic cable', c: '#8fd3ff' }, sat: { n: 'Laser satellites', c: '#a98dff' }, light: { n: 'Light in a straight line', c: '#ffffff' }
};
const vec = (lon, lat) => { const a = lon * RAD, b = lat * RAD; return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]; };
const ang = (p, q) => { const [a, b, c] = vec(...p), [d, e, f] = vec(...q); return Math.atan2(Math.hypot(b * f - c * e, c * d - a * f, a * e - b * d), a * d + b * e + c * f); };
const flat = 1 / 298.257223563, low = la => Math.atan((1 - flat) * Math.tan(la * RAD)) / RAD;
function km(p, q) { // the shortest way over the real, slightly flattened Earth: Vincenty's formula on the WGS 84 ellipsoid
  const L = wrap(q[0] - p[0]) * RAD, u = low(p[1]) * RAD, v = low(q[1]) * RAD, su = Math.sin(u), cu = Math.cos(u), sv = Math.sin(v), cv = Math.cos(v); let l = L, s, c, w, a, m;
  for (let i = 0; i < 500; i++) {
    const x = Math.sin(l), y = Math.cos(l); s = Math.hypot(cv * x, cu * sv - su * cv * y); if (s < 1e-12) return 0;
    c = su * sv + cu * cv * y; w = Math.atan2(s, c); const z = cu * cv * x / s; a = 1 - z * z; m = a > 1e-12 ? c - 2 * su * sv / a : 0;
    const k = flat / 16 * a * (4 + flat * (4 - 3 * a)), n = L + (1 - k) * flat * z * (w + k * s * (m + k * c * (2 * m * m - 1))), d = Math.abs(n - l); l = n; if (d < 1e-12) break;
  }
  const h = a * (1 / (1 - flat) ** 2 - 1), A = 1 + h / 16384 * (4096 + h * (h * (320 - 175 * h) - 768)), B = h / 1024 * (256 + h * (h * (74 - 47 * h) - 128));
  return 6378.137 * (1 - flat) * A * (w - B * s * (m + B / 4 * (c * (2 * m * m - 1) - B / 6 * m * (4 * s * s - 3) * (4 * m * m - 3))));
}
function gc(p, q, n) { // n+1 points along the great circle
  const a = vec(...p), b = vec(...q), w = ang(p, q), s = Math.sin(w), o = [];
  for (let i = 0; i <= n; i++) { const f = i / n, u = s < 1e-9 ? 1 - f : Math.sin((1 - f) * w) / s, v = s < 1e-9 ? f : Math.sin(f * w) / s, x = a[0] * u + b[0] * v, y = a[1] * u + b[1] * v, z = a[2] * u + b[2] * v; o.push([Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]); }
  return o;
}
function dense(via) {
  const pts = [via[0]], cum = [0];
  for (let i = 1; i < via.length; i++) { const d = km(via[i - 1], via[i]), n = Math.max(1, Math.min(90, Math.ceil(d / Math.max(12, Math.min(45, d / 24))))), g = gc(via[i - 1], via[i], n); for (let j = 1; j <= n; j++) { pts.push(g[j]); cum.push(cum[cum.length - 1] + d / n); } }
  return { pts, cum, km: cum[cum.length - 1] };
}

function soft(via) { // cut the corners twice (Chaikin), ends stay put
  let p = via; for (let k = 0; k < 2; k++) { const o = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const g = gc(p[i], p[i + 1], 4); if (i) o.push(g[1]); if (i < p.length - 2) o.push(g[3]); } o.push(p[p.length - 1]); p = o; } return p;
}
const drawn = w => { const g = dense(w); if (w.length < 3) return g; const q = dense(soft(w)), f = g.km / q.km; return { pts: q.pts, cum: q.cum.map(v => v * f), km: g.km }; }; // round corners, but the length of the straight pieces
const city = { __proto__: null, ...Object.fromEntries(DATA.cities.map(c => [c.id, c])) };
const at = id => city[id] ? [city[id].lon, city[id].lat] : DATA.nodes[id];
const place = id => city[id] ? city[id].site || city[id].n : DATA.nodes[id][2];
const adj = {};
const EDGES = [];
const DETOUR = { sea: 1.15, land: 1.51, mw: 1.03, hf: 1.044 }; // sea and land: fitted by tools/fit.js to all cables whose time is known
const FIT = { n: 225, lo: 11, hi: 19 }; // that many cables; eight of ten known times lie between lo % below and hi % above the calculated one (written by tools/fit.js)
const detour = e => e.k || (e.m === 'fib' ? (e.sea ?? 0) * DETOUR.sea + (1 - (e.sea ?? 0)) * DETOUR.land : DETOUR[e.m]);
function link(e) {
  let g; if (e.stops) { // follow the drawn links between the stops; a stop may also be a plain [longitude, latitude]
    const pts = [], cum = [], id = x => typeof x === 'string';
    for (let i = 1, k0 = 0; i < e.stops.length; k0 = i, i++) {
      while (!id(e.stops[i])) i++; // plain points up to the next place form one line
      const p = e.stops[k0], q = e.stops[i], o = cum.length ? cum[cum.length - 1] : 0, both = i === k0 + 1, E = both && EDGES.filter(x => !x.stops && !x.hy && x.m === 'fib' && (x.a === p && x.b === q || x.b === p && x.a === q)).sort((u, v) => u.ms - v.ms)[0]; if (both && !E) throw Error('no link ' + p + ' ' + q);
      const D = E || drawn(e.stops.slice(k0, i + 1).map(x => id(x) ? at(x) : x)), rev = E && E.a !== p, n = D.pts.length, len = E ? E.geo : D.km; for (let j = k0 ? 1 : 0; j < n; j++) { const k = rev ? n - 1 - j : j; pts.push(D.pts[k]); cum.push(o + (rev ? len - D.cum[k] : D.cum[k])); }
    }
    g = { pts, cum, km: cum[cum.length - 1] };
  } else { const w = [at(e.a), ...(e.via || []), at(e.b)]; g = e.path || (e.m === 'fib' ? drawn(w) : dense(w)); }
  const sea = e.cabms ? e.cabms * GLASS : e.cab, len = sea ? sea + (e.land || 0) * DETOUR.land : g.km * detour(e), E = { ...e, i: EDGES.length, pts: g.pts, cum: g.cum, geo: g.km, len, est: e.ms == null, ms: e.ms ?? (e.m === 'fib' ? len / GLASS : len / AIR) };
  if (!E.est) E.len = Math.max(g.km, Math.min(E.len, E.ms * (E.m === 'fib' ? GLASS : AIR))); E.back = E.back ?? E.ms; EDGES.push(E); (adj[e.a] ??= []).push([e.b, E]); if (!E.one) (adj[e.b] ??= []).push([e.a, E]);
}
DATA.edges.forEach(link);
const works = (E, S) => !((E.m === 'mw' || E.hy) && !S.mw || E.m === 'hf' && !S.hf);

const memo = {};
function tree(src, sc) { // shortest times from one city, given which media work
  const key = src + sc; if (memo[key]) return memo[key]; const S = SCEN[sc], D = { [src]: 0 }, prev = {}, done = {};
  for (;;) {
    let u = null; for (const k in D) if (!done[k] && (u === null || D[k] < D[u])) u = k; if (u === null) break; done[u] = 1;
    for (const [v, E] of adj[u] || []) { if (!works(E, S)) continue; const t = D[u] + (E.a === u ? E.ms : E.back); if (t < (D[v] ?? 1e9)) { D[v] = t; prev[v] = [u, E]; } }
  }
  return memo[key] = { D, prev };
}
function route(a, b, sc) {
  const { D, prev } = tree(a, sc); if (D[b] == null) return null; const legs = []; let v = b;
  while (v !== a) { const [u, E] = prev[v]; legs.unshift({ from: u, to: v, E, m: E.m, ms: E.a === u ? E.ms : E.back, len: E.len, rev: E.a !== u }); v = u; }
  // A known time for the whole trip replaces our chain when it is at most 6% longer, or when more than 15% of the chain is calculated cable.
  // If only one of the two uses radio, more than 15% must be calculated and the known time at most 10% longer. A time from an ordinary network never replaces a chain with radio.
  const airy = ls => ls.some(l => l.m !== 'fib' || l.E.hy), guess = legs.reduce((s, l) => s + (l.E.est && l.m === 'fib' ? l.ms : 0), 0) / D[b] > .15; let use = legs, ms = D[b];
  const own = (adj[a] || []).filter(([v, E]) => v === b && !E.est && works(E, SCEN[sc])).map(([, E]) => ({ from: a, to: b, E, m: E.m, ms: E.a === a ? E.ms : E.back, len: E.len, rev: E.a !== a }));
  const quickest = l => l.sort((p, q) => p.ms - q.ms)[0], d0 = quickest(own.filter(q => airy([q]) === airy(legs) ? guess || q.ms <= ms * 1.06 : guess && q.ms <= ms * 1.1 && !(q.E.ord && airy(legs)))); if (d0) { const d = quickest(own.filter(q => !q.E.ord && q.ms <= d0.ms)) || d0; use = [d]; ms = d.ms; } // then the quickest published link of this pair counts
  // est: some leg is estimated, quoted or a ping. sum: our own total over several links, which nobody sells or guarantees.
  const est = use.some(l => l.E.est || l.E.qt || l.E.ord), sum = use.length > 1; return shape({ legs: use, ms, air: airy(use), est, sum, lim: !est && !sum && use[0].E.lim, len: use.reduce((s, l) => s + l.len, 0) });
}
const F2 = 300 / RE, MAXHOP = 3400;
function shape(r) { // sampled path: longitude, latitude, altitude and arrival time for each point
  const P = r.P = []; let t0 = 0;
  r.legs.forEach((l, li) => {
    const E = l.E, n = E.pts.length; l.t0 = t0; l.t1 = t0 + l.ms; l.hops = l.m === 'hf' ? Math.ceil(E.geo / MAXHOP) : l.m === 'mw' ? Math.max(1, Math.round((E.hopN || E.towers - 1 || E.geo / 55))) : 0;
    for (let i = 0; i < n; i++) { const j = l.rev ? n - 1 - i : i, f = l.rev ? 1 - E.cum[j] / E.geo : E.cum[j] / E.geo; P.push({ lon: E.pts[j][0], lat: E.pts[j][1], t: t0 + f * l.ms, li, f, alt: l.m === 'hf' ? F2 * Math.sin(Math.PI * (f * l.hops % 1)) : 0 }); }
    t0 += l.ms;
  }); return r;
}
function where(r, t) { // interpolated position at time t
  const P = r.P; if (t <= 0) return P[0]; if (t >= r.ms) return P[P.length - 1]; let a = 0, b = P.length - 1; while (b - a > 1) { const m = a + b >> 1; if (P[m].t <= t) a = m; else b = m; }
  const p = P[a], q = P[b], u = q.t > p.t ? (t - p.t) / (q.t - p.t) : 0, l = r.legs[p.li === q.li ? p.li : q.li]; let dl = wrap(q.lon - p.lon); const f = p.li === q.li ? p.f + (q.f - p.f) * u : 0;
  return { lon: p.lon + dl * u, lat: p.lat + (q.lat - p.lat) * u, li: q.li, f, t, alt: l.m === 'hf' ? F2 * Math.sin(Math.PI * (f * l.hops % 1)) : l.m === 'sat' ? p.alt + (q.alt - p.alt) * u : 0 };
}
const leg1 = (m, a, b, ms) => { const g = dense([at(a), at(b)]); return shape({ ms, len: g.km, legs: [{ from: a, to: b, m, ms, len: g.km, E: { pts: g.pts, cum: g.cum, geo: g.km, m }, rev: false }] }); };
const straight = (a, b) => leg1('light', a, b, km(at(a), at(b)) / C);
const noteOf = (a, b) => DATA.notes[a + '-' + b] || DATA.notes[b + '-' + a];
const ordinary = (a, b) => DATA.net[a + '-' + b] || DATA.net[b + '-' + a];

// Where an ordinary network is measured faster than our estimate or our own sum, the measured time replaces it. A third entry in DATA.net says that an end is far from its city; such a time replaces nothing.
Object.keys(DATA.net).map(k => { const [a, b] = k.split('-'), [t, src, off] = DATA.net[k], r = route(a, b, 'both'); return !off && r && (r.est || r.sum) && r.ms > t / 2 ? { r, a, b, t: t / 2, src } : null; }).filter(Boolean).forEach(({ r, a, b, t, src }) => {
  const pts = r.P.map(p => [p.lon, p.lat]), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + km(pts[i - 1], pts[i]));
  const sum = f => r.legs.reduce((s, l) => s + f(l.E), 0), geo = sum(E => E.geo), f = geo / cum[cum.length - 1], sea = sum(E => E.geo * (E.sea || 0)) / geo;
  link({ m: 'fib', a, b, ms: t, ord: 1, sea, src, op: src === 'zenp' ? 'Measured on Zenlayer’s private backbone' : 'Measured on an ordinary network. A private line may be faster.', path: { pts, cum: cum.map(v => v * f), km: geo } });
});
// An estimated cable steps aside when the same two places have a published or measured time.
for (const u in adj) adj[u] = adj[u].filter(([v, E]) => !(E.est && E.m === 'fib' && adj[u].some(([w, X]) => w === v && X.m === 'fib' && !X.est && !X.hy)));
for (const k in memo) delete memo[k];
{ const used = new Set(Object.values(adj).flat().map(x => x[1])); for (const E of EDGES) E.off = !used.has(E); }
const LIVE = EDGES.filter(E => !E.off);
{ const n = {}; for (const E of EDGES) { const k = `${E.a}-${E.b}-${E.hy ? 'hy' : E.m}`; n[k] = (n[k] || 0) + 1; E.key = E.id || (n[k] > 1 ? k + n[k] : k); } } // the name under which facts.js keeps the sources of a link
