// The page: camera moves, map drawing, journey cross-sections, detail card, shockwave mode.
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const S = { a: 'nyc', b: 'lon', sc: 'clear', mode: 'trade', play: !calm, pace: 1, t: calm ? 1e9 : 0, hover: null, pick: false, sun: sunAt(Date.now()), sats: true, air: true, views: {}, region: 'world', over: null, view: 1, freeze: 0, arr: 0, deep: false, det: false };
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem('atlas-' + k); localStorage.setItem('atlas-' + k, v); } catch { return null; } };
let booted = false, sec = document.getElementById(location.hash.slice(1)); // sec: a section of this page that the address names
let R = {}, dirty = true, fly = null, hold = 0, dpr = 1;
const gcv = $('gl'), ncv = $('net'), fcv = $('fx'), jcv = $('jbase'), kcv = $('jfx');
const nx = ncv.getContext('2d'), fx = fcv.getContext('2d'), jx = jcv.getContext('2d'), kx = kcv.getContext('2d');
const o1 = {}, o2 = {};
const wide = matchMedia('(min-width:1061px)');
const finger = matchMedia('(pointer:coarse)').matches, TAP = finger ? 'Tap' : 'Click';

// ---------- small drawings, reused on the map and in the cross-sections
function tower(c, x, y, s, col = '#ff5c8a') { // y is the foot
  c.strokeStyle = col; c.lineWidth = Math.max(.8, s / 17); c.beginPath(); const w = s * .2, t = y - s;
  c.moveTo(x - w, y); c.lineTo(x - w * .18, t); c.moveTo(x + w, y); c.lineTo(x + w * .18, t);
  for (let i = 0; i < 3; i++) { const p = i / 3, q = (i + 1) / 3, a = w * (1 - p * .82), b = w * (1 - q * .82); c.moveTo(x - a, y - s * p); c.lineTo(x + b, y - s * q); c.moveTo(x + a, y - s * p); c.lineTo(x - b, y - s * q); }
  c.moveTo(x, t); c.lineTo(x, t - s * .16); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - w * .5, t + s * .1, s * .06, s * .1, 0, 0, 7); c.ellipse(x + w * .5, t + s * .1, s * .06, s * .1, 0, 0, 7); c.fill();
}
function mast(c, x, y, s) { c.strokeStyle = '#ffb877'; c.lineWidth = Math.max(1, s / 15); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s); for (let i = 0; i < 4; i++) { const w = s * (.44 - i * .08), h = y - s * (.42 + i * .17); c.moveTo(x - w, h); c.lineTo(x + w, h); } c.stroke(); }
function rack(c, x, y, s, col = '#fff') { // centred server cabinet
  const w = s * .8, l = x - w / 2, t = y - s / 2; c.fillStyle = '#071d33'; c.strokeStyle = col; c.lineWidth = Math.max(1, s / 13); c.beginPath(); c.roundRect(l, t, w, s, s * .1); c.fill(); c.stroke(); c.fillStyle = col;
  for (let i = 0; i < 3; i++) { const h = t + s * (.2 + i * .23); c.fillRect(l + w * .2, h, w * .36, s * .09); c.fillRect(l + w * .68, h, w * .13, s * .09); }
}
function sat(c, x, y, s) { c.fillStyle = MED.sat.c; c.fillRect(x - s * .16, y - s * .2, s * .32, s * .4); c.globalAlpha *= .8; c.fillRect(x - s * .85, y - s * .13, s * .55, s * .26); c.fillRect(x + s * .3, y - s * .13, s * .55, s * .26); c.globalAlpha /= .8; }
const glows = {};
function glow(c, x, y, r, col) { const g = glows[col] ??= (() => { const v = document.createElement('canvas'); v.width = v.height = 64; const q = v.getContext('2d'), d = q.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, col); d.addColorStop(.25, col + '99'); d.addColorStop(1, col + '00'); q.fillStyle = d; q.fillRect(0, 0, 64, 64); return v; })(); c.drawImage(g, x - r, y - r, r * 2, r * 2); }

// ---------- camera
const free = () => { const w = wide.matches; return { l: 44, r: cam.w - (w ? $('card').offsetWidth + 40 : 44), t: $('head').offsetHeight + (w ? 44 : 34), b: cam.h - (w ? $('foot').offsetHeight + 72 : 24) }; };
function fit(pts, tilt = 22) { // camera that shows all points inside the free part of the stage
  const f = free(), W = f.r - f.l, H = f.b - f.t, save = { ...cam }, keep = S.view, c = { ...cam, r: 0, cx: (f.l + f.r) / 2, cy: (f.t + f.b) / 2 }, kx0 = Math.max(W, H) * (S.mode === 'trade' && R.light.len < 200 ? 11 : 5.6);
  const box = () => { let a = 1e9, b = -1e9, p = 1e9, q = -1e9; for (const s of pts) { project(s[0], s[1], s[2] || 0, o1); if (!o1.v) continue; a = Math.min(a, o1.x); b = Math.max(b, o1.x); p = Math.min(p, o1.y); q = Math.max(q, o1.y); } return [a, b, p, q]; };
  if (keep < .5) {
    let u = pts[0][0], lo = u, hi = u, la = 90, lb = -90; for (const p of pts) { u += wrap(p[0] - u); lo = Math.min(lo, u); hi = Math.max(hi, u); la = Math.min(la, p[1]); lb = Math.max(lb, p[1]); }
    if (hi - lo > 300) { lo = -170; hi = 190; } c.lon = wrap((lo + hi) / 2); c.lat = (la + lb) / 2; Object.assign(cam, c, { m: 0, k: 1, ox: 0, oy: 0, cx: 0, cy: 0 });
    let b = box(); c.k = Math.min(W / Math.max(.02, b[1] - b[0]), H / Math.max(.02, b[3] - b[2]), kx0) * .93; const my = -(b[2] + b[3]) / 2 + eeY(c.lat * RAD); let l0 = -80, l1 = 80; for (let i = 0; i < 30; i++) { const mid = (l0 + l1) / 2; eeY(mid * RAD) < my ? l0 = mid : l1 = mid; } c.lat = l0; c.ox = c.oy = 0; c.k = Math.max(c.k, Math.min(cam.w / 5.6, c.k * 1.06));
  } else {
    const s = [0, 0, 0]; for (const p of pts) { const v = vec(p[0], p[1]); s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; } const mid = [Math.atan2(s[1], s[0]) / RAD, Math.atan2(s[2], Math.hypot(s[0], s[1])) / RAD]; let far = 0; for (const p of pts) far = Math.max(far, ang(mid, p) / RAD);
    const lean = tilt + (S.mode === 'trade' ? 26 * Math.max(0, Math.min(1, (far - 6) / 9)) : 0); c.lon = mid[0]; c.lat = Math.max(-60, mid[1] - Math.max(0, Math.min(lean, 72 - far))); let top = -1; for (let q = -45; q <= 45; q += 5) { // turn the globe a little when that shows the route larger
      Object.assign(cam, c, { m: 1, k: 1, ox: 0, oy: 0, cx: 0, cy: 0, r: q * RAD }); const b = box(), k = Math.min(W / Math.max(.02, b[1] - b[0]), H / Math.max(.02, b[3] - b[2]), kx0) * .92, v = k * (1 - Math.abs(q) * .004); if (v > top) { top = v; Object.assign(c, { k, r: q * RAD, ox: (b[0] + b[1]) / 2, oy: -(b[2] + b[3]) / 2 }); } }
    c.k = Math.max(c.k, Math.min(W * .5, H * .62));
  }
  Object.assign(cam, save); return { lon: c.lon, lat: c.lat, k: c.k, ox: c.ox, oy: c.oy, cx: c.cx, cy: c.cy, r: c.r };
}
function home() { // the whole Earth; on wide screens the flat map may slide a little under the card, where only the Pacific is
  const f = free(), W = f.r - f.l, H = f.b - f.t, cx = (f.l + f.r) / 2, big = wide.matches ? 1.12 : 1; if (S.view < .5) { const k = Math.min(W * big / 5.45, H / 2.35); return { r: 0, lon: 12, lat: 8, k, ox: 0, oy: 0, cx: Math.max(cx, f.l + k * 2.72), cy: (f.t + f.b) / 2 }; }
  return { r: 0, lon: cam.lon, lat: 24, k: Math.min(W * .47, H * .56), ox: 0, oy: 0, cx, cy: (f.t + f.b) / 2 };
}
const REGION = { world: null, us: [[-119, 33.5], [-123, 48.5], [-79, 44.5], [-74, 40.4], [-77.5, 38.6], [-88.5, 41.5]], eu: [[-4.5, 40], [18.5, 59.6], [9.2, 45], [-1, 51.8], [13, 50]], asia: [[140, 36], [104, 1], [114, 22], [121, 31.5]] };
const target = () => S.mode === 'trade' ? fit(framePts()) : S.mode === 'radio' && REGION[S.region] ? fit(REGION[S.region], 10) : S.mode === 'radio' && S.view ? (h => ({ ...h, lon: -78, lat: 58, ...(wide.matches ? { k: h.k * .94, cy: h.cy + 22 } : cam.w > 500 ? { k: h.k * .9, cy: h.cy + 18 } : {}) }))(home()) : { ...home(), ...(S.view ? { lon: city[S.a].lon, lat: city[S.a].lat * .5 } : {}) };
function go(to, ms = 1500) { if (calm) ms = 1; const d = Math.hypot(wrap(to.lon - cam.lon), to.lat - cam.lat); fly = { a: { ...cam }, b: { m: S.view, r: 0, ...to }, t: 0, ms, dip: Math.min(.55, d / 260) }; }
function stepFly(dt) {
  const f = fly; f.t = Math.min(1, f.t + dt / f.ms); const e = f.t < .5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2, L = (p, q) => p + (q - p) * e;
  cam.lon = wrap(f.a.lon + wrap(f.b.lon - f.a.lon) * e); for (const k of ['lat', 'ox', 'oy', 'cx', 'cy', 'm', 'r']) cam[k] = L(f.a[k], f.b[k]);
  cam.k = Math.exp(L(Math.log(f.a.k), Math.log(f.b.k))) * (1 - f.dip * Math.sin(Math.PI * e)); if (f.t >= 1) fly = null; dirty = true;
}
function framePts() { const p = []; for (const r of S.mode === 'trade' ? [R.light, R.best, R.glass, R.live] : []) if (r) for (let i = 0; i < r.P.length; i += 3) p.push([r.P[i].lon, r.P[i].lat, r.P[i].alt]); if (S.mode === 'trade') for (const id of [S.a, S.b]) p.push(at(id)); return p; }
const frame = ms => go(target(), ms);

// ---------- static map layer
const split = d => cam.m < 1 && Math.abs(o1.d - d) > Math.PI; // two neighbours on opposite edges of the flat map
function trace(c, P, lift = 0) { let pen = false, ld = 0; c.beginPath(); for (const p of P) { project(p.lon ?? p[0], p.lat ?? p[1], (p.alt || 0) * lift, o1); if (!o1.v || pen && split(ld)) { pen = false; if (!o1.v) continue; } pen ? c.lineTo(o1.x, o1.y) : c.moveTo(o1.x, o1.y); pen = true; ld = o1.d; } }
const legPts = (r, i) => r.P.filter(p => p.li === i);
const SEAS = [['Atlantic Ocean', -38, 31], ['Pacific Ocean', -138, 23], ['Pacific Ocean', 165, 21], ['Pacific Ocean', -125, -15], ['Atlantic Ocean', -45, 22], ['Indian Ocean', 78, -20], ['Southern Atlantic', -18, -28], ['Southern Atlantic', -13, -20], ['Arctic Ocean', -4, 71]];
function unproject(x, y) { // screen to longitude and latitude, or null off the Earth
  let gx = (x - cam.cx) / cam.k + cam.ox * cam.m, gy = -(y - cam.cy) / cam.k + cam.oy * cam.m;
  if (cam.m > .5) { const a = gx * Math.cos(cam.r) + gy * Math.sin(cam.r), b = -gx * Math.sin(cam.r) + gy * Math.cos(cam.r), q = a * a + b * b; if (q > 1) return null; const c = Math.sqrt(1 - q), l0 = cam.lat * RAD; return [wrap(cam.lon + Math.atan2(a, c * Math.cos(l0) - b * Math.sin(l0)) / RAD), Math.asin(c * Math.sin(l0) + b * Math.cos(l0)) / RAD]; }
  const Y = gy + eeY(cam.lat * RAD); let lo = -Math.PI / 2, hi = Math.PI / 2; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; eeY(m) < Y ? lo = m : hi = m; } return [wrap(cam.lon + gx / eeX(1, lo) / RAD), lo / RAD];
}
let VEC = null;
function unpack() { // GEO holds steps in hundredths of a degree
  if (VEC || typeof GEO === 'undefined') return; VEC = {}; for (const k of ['b', 'd', 's', 'r', 'c']) VEC[k] = GEO[k].map(a => { const q = k === 'c' ? 10 : 100, o = []; let x = 0, y = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x / q, y / q]); x0 = Math.min(x0, x / q); x1 = Math.max(x1, x / q); y0 = Math.min(y0, y / q); y1 = Math.max(y1, y / q); } const m = [(x0 + x1) / 2, (y0 + y1) / 2]; return { p: o, m, r: Math.hypot((x1 - x0) / 2 * Math.cos(m[1] * RAD), (y1 - y0) / 2) * RAD + .02 }; });
}
function drawLand(c) { // borders and rivers, sharp at any zoom
  if (!VEC) return; const mid = unproject(cam.w / 2, cam.h / 2), R0 = Math.hypot(cam.w, cam.h) / 2 / cam.k * (cam.m > .5 ? 1.25 : 1.4), up = (a, b) => Math.max(0, Math.min(1, (cam.k - a) / (b - a)));
  for (const [k, col, a, w] of [['c', '#8fd3ff', earth.ok ? 0 : .55, 1.2], ['r', '#6fbfe6', .5 * up(700, 1700), 1], ['s', '#d6e8f4', .2 * up(900, 2000), 1], ['b', '#d6e8f4', .16 + .26 * up(300, 1500), 1], ['d', '#d6e8f4', .16 + .3 * up(300, 1500), 1]]) { if (a < .02) continue; c.setLineDash(k === 'd' ? [3, 4] : []); c.strokeStyle = col; c.lineWidth = w; c.globalAlpha = a; c.beginPath(); for (const l of VEC[k]) { if (mid && R0 < 1.5 && ang(mid, l.m) > R0 + l.r) continue; let pen = 0, ld = 0; for (const p of l.p) { project(p[0], p[1], 0, o1); if (!o1.v || pen && split(ld)) { pen = 0; if (!o1.v) continue; } pen++ ? c.lineTo(o1.x, o1.y) : c.moveTo(o1.x, o1.y); ld = o1.d; } } c.stroke(); } c.setLineDash([]); c.globalAlpha = 1;
}
let UI = []; const hit = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
function measureUI() { const st = $('stage').getBoundingClientRect(); UI = ['brand', 'rtitle', 'ask', 'mode', 'hint', ...(wide.matches ? ['journey', 'tools', 'card'] : [])].map(i => { const q = $(i).getBoundingClientRect(); return [q.left - st.left - 6, q.top - st.top - 4, q.width + 12, q.height + 8]; }).filter(b => b[2] > 12); const hd = $('head').getBoundingClientRect(); UI.push([0, 0, hd.right - st.left + 12, hd.bottom - st.top + 8]); if (wide.matches) UI.push([0, st.height - 44, st.width, 44]); if (S.mode !== 'trade' || !R.sat || !wide.matches) return; { const q = $('journey').getBoundingClientRect(); UI.push([14, q.top - st.top - 46, 370, 40]); } }
function drawNet() {
  const c = nx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, cam.w, cam.h); c.lineJoin = c.lineCap = 'round'; const trade = S.mode === 'trade', radio = S.mode === 'radio'; drawLand(c);
  // every link in the data, dimmed when a pair is in focus
  for (const E of EDGES) { if (E.stops || E.path || radio && E.m !== 'fib' || !S.air && !radio && E.m !== 'fib') continue; if (trade && E.m === 'hf') continue; const down = !works(E, SCEN[S.sc]); c.globalAlpha = (down ? .10 : E.m === 'fib' ? .30 : .55) * (trade ? .62 : radio ? .4 : 1); c.strokeStyle = MED[E.m].c; c.lineWidth = E.m === 'fib' ? 1 : 1.2; trace(c, E.pts); c.stroke(); } c.globalAlpha = 1;
  if (trade) { const q = k => (S.pick ? .22 : 1) * (S.look && S.look !== k ? .18 : 1); if (R.wish) paintWish(c, R.wish, q('wish') * (wishDead() ? .3 : 1)); paintRoute(c, R.light, q('light')); paintRoute(c, R.glass, q('glass')); if (R.dead) paintRoute(c, R.dead, .3 * q('air')); if (R.best !== R.glass) paintRoute(c, R.best, q('air')); }
  if (radio) for (const k of ['hy', 'mw', 'hf']) for (const r of R.air) { const E = r.legs[0].E; if ((E.hy ? 'hy' : E.m) === k) paintRoute(c, r, works(E, SCEN[S.sc]) ? 1 : .16); } c.globalAlpha = 1;
  cityMarks(c);
}
function paintWish(c, r, a) { // a radio link that nobody is known to run: thin dashes only
  const hf = r.legs[0].m === 'hf'; c.strokeStyle = MED[r.legs[0].m].c; if (!hf) { c.globalAlpha = .28 * a; c.lineWidth = 6; trace(c, r.P); c.stroke(); c.globalAlpha = 1; return; }
  c.globalAlpha = .8 * a; c.lineWidth = 1.5; c.setLineDash([3, 6]); trace(c, r.P, 1); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
}
function paintRoute(c, r, a = 1) {
  if (!r) return; r.legs.forEach((l, i) => {
    const P = legPts(r, i), col = MED[l.m].c; c.globalAlpha = a; c.strokeStyle = col;
    if (l.m === 'light') { c.setLineDash([1.5, 7]); c.lineWidth = 1.8; c.globalAlpha = a * .8; trace(c, P); c.stroke(); c.setLineDash([]); return; }
    if (l.m === 'hf') { // ground shadow, then the hops
      c.globalAlpha = a * .3; c.lineWidth = 1.2; trace(c, P); c.stroke(); c.globalAlpha = a * .22; c.lineWidth = 8; trace(c, P, 1); c.stroke(); c.globalAlpha = a; c.lineWidth = 2.2; trace(c, P, 1); c.stroke();
      for (let h = 1; h < l.hops; h++) { const p = where(r, l.t0 + l.ms * h / l.hops); project(p.lon, p.lat, 0, o1); if (o1.v) { c.globalAlpha = a * .8; c.lineWidth = 1.2; for (const q of [4, 8, 12]) { c.beginPath(); c.ellipse(o1.x, o1.y, q, q * .45, 0, 0, 7); c.stroke(); c.globalAlpha *= .6; } } }
      for (const p of [P[0], P[P.length - 1]]) { project(p.lon, p.lat, 0, o1); if (o1.v) { c.globalAlpha = a; mast(c, o1.x, o1.y - 7, 20); } } c.globalAlpha = 1; return;
    }
    c.globalAlpha = a * (l.E.hy && S.mode === 'radio' ? .06 : .20); c.lineWidth = 9; trace(c, P); c.stroke(); c.globalAlpha = a; c.lineWidth = 2.4; trace(c, P); c.stroke(); if (l.E.hy) { c.strokeStyle = MED.mw.c; c.setLineDash([6, 9]); trace(c, P); c.stroke(); c.setLineDash([]); c.strokeStyle = col; }
    const pxkm = cam.k / RE;
    if (l.m === 'mw') { const hop = l.E.geo / l.hops, st = Math.max(1, Math.ceil(17 / (hop * pxkm))), sz = Math.max(9, Math.min(24, hop * st * pxkm * .8)); if (l.E.geo * pxkm > (S.mode === 'radio' ? 60 : 30)) for (let h = 0; h <= l.hops; h += st) { const p = where(r, l.t0 + l.ms * h / l.hops); if (h && h < l.hops && relief.c && !relief.land(p.lon, p.lat)) continue; project(p.lon, p.lat, 0, o1); if (o1.v) tower(c, o1.x, o1.y, sz); } }
    else { // landing stations where the cable meets the coast
      const E = l.E; if (E.shore) for (const s of E.shore) { project(E.pts[s][0], E.pts[s][1], 0, o1); if (o1.v) { c.fillStyle = '#071d33'; c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.rect(o1.x - 3.5, o1.y - 3.5, 7, 7); c.fill(); c.stroke(); } }
    }
  }); c.globalAlpha = 1;
}
let hits = [], LAB = [];
function tells() { // the longest blocked leg of each kind, shortwave that works in the rain, and the theoretical link
  if (S.mode !== 'trade' || S.pick || !S.air || !R.best) return []; const o = [], big = (r, ok) => r.legs.filter(ok).sort((p, q) => q.len - p.len)[0];
  if (R.dead) for (const m of ['hf', 'mw']) { const l = big(R.dead, l => (m === 'hf' ? l.m === 'hf' : l.m === 'mw' || l.E.hy) && !works(l.E, SCEN[S.sc])); if (l) o.push([R.dead, l, m === 'hf' ? 'storm blocks shortwave' : 'rain blocks the towers', true]); }
  if (S.sc === 'rain') { const l = big(R.best, l => l.m === 'hf'); if (l) o.push([R.best, l, 'shortwave passes through rain', false]); }
  if (R.wish && R.wish.legs[0].m === 'hf') o.push([R.wish, R.wish.legs[0], wishDead() ? 'shortwave, in theory: storm blocks it' : 'shortwave, in theory', false]); return o;
}
function cityMarks(c) {
  const boxes = UI.slice(), dots = [], way = []; hits = []; LAB = []; const trade = S.mode === 'trade', ends = trade ? [S.a, S.b] : S.mode === 'radio' ? [] : [S.a], must = trade && R.best ? [...ends, ...[R.best, R.glass].flatMap(r => r.legs.flatMap(l => [l.from, l.to, ...(l.E.stops || [])]))] : S.mode === 'radio' ? ['nyc', 'lon', 'chi', 'fra', 'tyo'] : ends;
  const rank = t => ends.includes(t.id) ? 0 : must.includes(t.id) ? .5 : t.tier, list = DATA.cities.map(t => { project(t.lon, t.lat, 0, o1); return { t, x: o1.x, y: o1.y, v: o1.v, n: rank(t) }; }).filter(q => q.v && q.x > -20 && q.x < cam.w + 20 && q.y > -20 && q.y < cam.h + 20 && (q.n === 0 || !UI.some(b => hit([q.x - 3, q.y - 3, 6, 6], b)))).sort((p, q) => p.n - q.n);
  for (const q of list) (q.n === 0 ? boxes : dots).push(q.n === 0 ? [q.x - 12, q.y - 12, 24, 24] : [q.x - 4, q.y - 4, 8, 8]);
  if (trade) for (const [r, lift] of [[R.best, 1], [R.glass, 0], [R.light, 0], [R.wish, 1]]) { let lx = -99, ly = -99; if (r) for (const p of r.P) { project(p.lon, p.lat, p.alt * lift, o1); if (o1.v && Math.hypot(o1.x - lx, o1.y - ly) > 11) { way.push(Object.assign([o1.x - 5, o1.y - 5, 10, 10], { r })); lx = o1.x; ly = o1.y; } } } // names keep off the routes
  const lit = way.slice(), sky0 = R.live && (R.first ??= R.live); if (trade && sky0) for (const p of sky0.P) { // the first chain only, so that names stay still when the satellites change
    project(p.lon, p.lat, p.alt, o1); if (o1.v) lit.push([o1.x - 6, o1.y - 6, 12, 12]); } if (trade && sky0) for (const q of sky0.N.slice(1, -1)) { project(q[0], q[1], q[2], o1); if (o1.v) lit.push([o1.x - 20, o1.y - 9, 40, 18]); }
  for (const [r, l, text, cross] of tells()) { // what the weather does, written on the link itself
    const font = `600 12.5px ${FONT}`, col = l.m === 'hf' ? '#ffc997' : '#ff9db8'; c.font = font; const w = c.measureText(text).width; let best = null;
    for (const f of [.5, .42, .58, .34, .66, .26, .74]) { const p = where(r, l.t0 + l.ms * f); project(p.lon, p.lat, p.alt, o1); if (!o1.v) continue; const { x, y } = o1; if (boxes.some(z => hit([x - 9, y - 9, 18, 18], z))) continue;
      for (const [u, v] of [[x + 15, y + 4], [x - 15 - w, y + 4], [x - w / 2, y - 17], [x - w / 2, y + 27], [x + 8, y - 13], [x - 8 - w, y - 13], [x + 8, y + 22], [x - 8 - w, y + 22]]) { const b = [u - 5, v - 14, w + 10, 20]; if (u < 8 || u + w > cam.w - 8 || v < 16 || v > cam.h - 10 || boxes.some(z => hit(b, z))) continue; const cost = lit.reduce((n, z) => n + hit(b, z), 0) + Math.abs(f - .5); if (!best || cost < best.cost) best = { cost, x, y, u, v }; } }
    if (!best || !cross && best.cost > 6) continue; const { x, y, u, v } = best;
    if (cross) { c.globalAlpha = 1; c.fillStyle = '#071d33'; c.strokeStyle = col; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - 3.6, y - 3.6); c.lineTo(x + 3.6, y + 3.6); c.moveTo(x + 3.6, y - 3.6); c.lineTo(x - 3.6, y + 3.6); c.stroke(); boxes.push([x - 10, y - 10, 20, 20]); }
    boxes.push([u - 4, v - 13, w + 8, 18]); LAB.push({ n: text, x: u, y: v, font, col, b: [u - 4, v - 14, w + 8, 20] }); }
  for (const { t, x, y, n } of list) {
    const end = n === 0, hot = end || S.hover === t.id; hits.push([t.id, x, y]);
    if (end) { glow(c, x, y, 34, '#ffffff'); c.fillStyle = '#071d33'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); c.stroke(); rack(c, x, y, 10); }
    else { const s = t.tier === 1 ? 3.2 : 2.4; glow(c, x, y, s * 4, '#ffffff'); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, hot ? 5 : s, 0, 7); c.fill(); }
    if (n === 3 && cam.k < 260 && !hot) continue;
    const sz = end ? 15 : t.tier === 1 ? 13 : 12, font = `${end ? 700 : t.tier === 1 ? 600 : 450} ${sz}px ${FONT}`; c.font = font; const w = c.measureText(t.n).width, g = end ? 16 : 9, d = g * .8, spots = [[x + g, y + 5, 1, 0], [x - g - w, y + 5, -1, 0], [x - w / 2, y - g - 2, 0, -1], [x - w / 2, y + g + sz - 1, 0, 1], [x + d, y - d, .7, -.7], [x - d - w, y - d, -.7, -.7], [x + d, y + d + sz * .8, .7, .7], [x - d - w, y + d + sz * .8, -.7, .7]];
    if (end && trade && R.best) { const p = where(R.best, R.best.ms * (t.id === S.a ? .12 : .88)), up = R.best.legs[t.id === S.a ? 0 : R.best.legs.length - 1].m !== 'fib'; project(p.lon, p.lat, 0, o1); const dx = o1.x - x, dy = o1.y - y, L = Math.hypot(dx, dy) || 1, bad = s => (s[2] * dx + s[3] * dy) / L + (up && s[3] < 0 ? .7 : 0) + (s[2] && s[3] ? .15 : 0); spots.sort((u, v) => bad(u) - bad(v)); }
    const free = spots.map(([px, py]) => [px, py, [px - 3, py - sz, w + 6, sz + 5]]).filter(([, , b]) => b[0] > 4 && b[0] + b[2] < cam.w - 4 && b[1] > 0 && b[1] + b[3] < cam.h), over = (b, l) => l.reduce((s, q) => s + Math.max(0, Math.min(b[0] + b[2], q[0] + q[2]) - Math.max(b[0], q[0])) * Math.max(0, Math.min(b[1] + b[3], q[1] + q[3]) - Math.max(b[1], q[1])), 0);
    let put = free.find(([, , b]) => !boxes.some(q => hit(b, q)) && (hot || !way.some(q => hit(b, q))) && (n < 2 || hot || !dots.some(q => hit(b, q))));
    if (!put && (n < 1 || hot)) put = free.map(q => [...q, over(q[2], boxes) * 4 + over(q[2], way)]).sort((p, q) => p[3] - q[3])[0]; if (!put || n === .5 && put[3] > 260) continue;
    boxes.push(put[2]); LAB.push({ id: t.id, n: t.n, x: put[0], y: put[1], font, col: hot || t.tier === 1 ? '#fff' : '#d3e5f3', end, b: [put[0] - 4, put[1] - sz - 2, w + 8, sz + 9] }); if (end && trade && t.id === S.b && R.best) { RES = result(LAB[LAB.length - 1], x, y); boxes.push(RES.b); LAB.push({ n: '', x: 0, y: 0, font, col: '#fff', b: RES.b }); }
  }
  // what the dotted line is; no name when the cable or the towers lie on top of it
  const gap = () => { let s = 0; for (const f of [.25, .5, .75]) { const p = where(R.light, R.light.ms * f); project(p.lon, p.lat, 0, o1); const { x, y } = o1; let m = 1e9; for (const [r, k] of [[R.glass, 0], [R.best, 1]]) for (const q of r.P) { project(q.lon, q.lat, q.alt * k, o1); if (o1.v) m = Math.min(m, Math.hypot(o1.x - x, o1.y - y)); } s += m / 3; } return s; };
  const far = (x, y) => { let own = 1e9, other = 1e9; for (const z of lit) { const d = Math.hypot(z[0] + z[2] / 2 - x, z[1] + z[3] / 2 - y); if (z.r === R.light) own = Math.min(own, d); else other = Math.min(other, d); } return own < other; }; // a name stands only where its own line is the nearest one
  if (trade && R.light && gap() >= 6) place: for (const s of ['light limit']) { c.font = `italic 400 12.5px ${FONT}`; const w = c.measureText(s).width; for (const f of [.5, .42, .58, .34, .66, .26, .74, .18, .82, .3, .7, .22, .78]) { const p = where(R.light, R.light.ms * f); project(p.lon, p.lat, 0, o1); if (!o1.v) continue; const { x, y } = o1, q = [[x + 9, y - 8], [x - w - 9, y - 8], [x + 9, y + 18], [x - w - 9, y + 18]].find(([a, b]) => a > 6 && a + w < cam.w - 6 && ![...boxes, ...lit, ...dots].some(z => hit([a - 3, b - 12, w + 6, 16], z)) && far(a + w / 2, b - 4)); if (q) { boxes.push([q[0], q[1] - 12, w, 16]); LAB.push({ n: s, x: q[0], y: q[1], font: c.font, col: 'rgba(255,255,255,.82)', b: [q[0] - 3, q[1] - 13, w + 6, 18] }); break place; } } }
  // seas, set in italic as on a chart
  c.textAlign = 'center'; c.fillStyle = 'rgba(160,212,240,.42)'; const zs = Math.max(12, Math.min(19, cam.k / 26)); c.font = `italic 400 ${zs}px ${FONT}`; if ('letterSpacing' in c) c.letterSpacing = '2px'; boxes.push(...dots);
  if (S.mode === 'radio') for (const r of R.air) for (const p of r.P) { project(p.lon, p.lat, p.alt, o1); if (o1.v) lit.push([o1.x - 5, o1.y - 5, 10, 10]); }
  const sea = {}; boxes.push(...lit); if (cam.k < 1500) for (const [n, lo, la] of SEAS) { // each name once per 420 pixels, at the first anchor with free water around it
    project(lo, la === 71 && cam.m > .5 ? 80 : la, 0, o1); const { x, y } = o1, sw = c.measureText(n).width + 24; if (!o1.v || (sea[n] || []).some(q => Math.abs(q - x) < 420) || cam.m > .5 && lo === 165 && Math.abs(wrap(cam.lon + 170)) < 65) continue;
    if (x - sw / 2 < 0 || x + sw / 2 > cam.w || boxes.some(b => hit([x - sw / 2, y - zs, sw, zs * 1.4], b)) || cam.m > .5 && Math.hypot(x - cam.cx + cam.k * cam.ox, y - cam.cy - cam.k * cam.oy) > cam.k * .8) continue; c.fillText(n, x, y); (sea[n] ??= []).push(x); } if ('letterSpacing' in c) c.letterSpacing = '0px';
}

// ---------- moving map layer
function packet(c, r, t, col, lift, z = 1) { // a head with a fading tail that follows the path; z makes it smaller on short links
  const T = Math.min(t, r.ms), span = Math.max(r.ms * .16, .02), n = 26; let px = null; for (let i = 0; i <= n; i++) { const s = T - span * (1 - i / n); if (s < 0) continue; const p = where(r, s); project(p.lon, p.lat, p.alt * lift, o1); if (!o1.v) { px = null; continue; } if (px && !split(px[2])) { c.globalAlpha = (i / n) ** 2; c.strokeStyle = col; c.lineWidth = (1 + 4.5 * i / n) * Math.max(.5, z); c.beginPath(); c.moveTo(px[0], px[1]); c.lineTo(o1.x, o1.y); c.stroke(); } px = [o1.x, o1.y, o1.d]; }
  c.globalAlpha = 1; if (px) { glow(c, px[0], px[1], 20 * z, col); c.fillStyle = '#fff'; c.beginPath(); c.arc(px[0], px[1], Math.max(1.6, 4.2 * z), 0, 7); c.fill(); }
}
let RES = null, SATB = null; // the places that the arrival time and the satellite label take, so that nothing else is written there
function result(l, X, Y) { // six places for the arrival time: beyond the name, on its other side, under, above, right and left of the dot
  fx.font = `600 15px ${FONT}`; const s = tm(R.best), w = fx.measureText(s).width, mid = l.x + (l.b[2] - 8 - w) / 2, d = l.y < Y - 6 ? -19 : 19, box = ([x, y]) => [x - 4, y - 14, w + 8, 18], bad = [...UI, ...LAB.filter(q => q !== l).map(q => q.b), [l.b[0], l.b[1] + 4, l.b[2], l.b[3] - 8], [X - 11, Y - 11, 22, 22]];
  const at = [[mid, l.y + d], [mid, l.y - d], [X - w / 2, Y + 33], [X - w / 2, Y - 21], [X + 18, Y + 5], [X - 18 - w, Y + 5]].map(([x, y]) => [Math.max(8, Math.min(cam.w - w - 8, x)), y]), p = at.find(q => q[1] > 16 && q[1] < cam.h - 6 && !bad.some(z => hit(box(q), z))) || at[0]; return { s, x: p[0], y: p[1], b: box(p) };
}
function pill(c, text, x, y, col) { // a small label next to a moving thing, tied to it with a short line
  c.font = `500 13px ${FONT}`; c.textAlign = 'left'; const w = c.measureText(text).width + 20, at = [[0, -34], [0, 34], [w / 2 + 30, 0], [-w / 2 - 30, 0], [0, -70], [0, 70], [-w / 3, 34], [w / 3, 34], [-w / 3, -34], [w / 3, -34]].map(([dx, dy]) => [Math.max(8, Math.min(cam.w - w - 8, x + dx - w / 2)), Math.min(cam.h - 18, Math.max(18, y + dy))]), spot = at.find(([a, b]) => ![...LAB.map(l => l.b), ...UI, ...(SATB ? [SATB] : [])].some(q => hit([a, b - 13, w, 26], q))); if (!spot) return; const [X, Y] = spot;
  c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(Math.max(X + 8, Math.min(X + w - 8, x)), Y > y ? Y - 13 : Y < y ? Y + 13 : Y); c.stroke(); c.fillStyle = 'rgba(5,22,41,.88)'; c.beginPath(); c.roundRect(X, Y - 13, w, 26, 8); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillText(text, X + 10, Y + 4.5);
}
function rainOn(c, r, now) { if (!r) return; c.strokeStyle = 'rgba(190,225,255,.75)'; c.lineWidth = 1.1; r.legs.forEach((l, i) => { if (l.m !== 'mw' && !l.E.hy) return; const n = Math.min(70, Math.max(10, l.E.geo * cam.k / RE / 7)); c.beginPath(); for (let j = 0; j < n; j++) { const p = where(r, l.t0 + l.ms * ((j * .618) % 1)); project(p.lon, p.lat, 0, o1); if (!o1.v) continue; const f = (now / 620 + j * .37) % 1, x = o1.x + ((j * 37) % 26) - 13, y = o1.y - 34 + f * 40; c.moveTo(x, y); c.lineTo(x - 2.5, y + 8); } c.stroke(); }); }
// A message crosses in tens of milliseconds, while a satellite moves 7.6 km a second: a few hundred metres per message.
// So the sky stands still while the message flies. Between two messages it runs ahead to the moment another chain is the shortest.
const HAND = 5000, MOVE = .42, DRAW = .36; // shares of the pause: satellites fly on, then the new chain is drawn next to the old one
function sky() {
  if (!S.sats || calm || S.mode !== 'trade' || !R.sat || S.t < R.T * 1.1 || !R.live) return; const h = R.hand ??= { t0: SAT.t, ids: R.live.ids, s: nextChain(S.a, S.b, SAT.t, R.live.ids) }, p = Math.min(1, hold / HAND), u = Math.min(1, p / MOVE), e = u * u * (3 - 2 * u);
  h.sec = Math.round(h.s * e); if (u < 1) { moveSats(SAT.t = h.t0 + h.s * e); R.live = satPath(S.a, S.b, SAT.xyz, h.ids); }
  else { if (!h.done) { h.done = 1; moveSats(SAT.t = h.t0 + h.s); h.old = satPath(S.a, S.b, SAT.xyz, h.ids); R.live = satPath(S.a, S.b) || R.live; } h.grow = Math.min(1, (p - MOVE) / DRAW); h.fade = Math.max(0, Math.min(1, (p - MOVE - DRAW) / .16)); }
}
function chain(c, L, a, upto = 1, old = false) { // laser path, its shadow on the ground, and a stem from each satellite down to it
  const n = L.N.length - 1, k = Math.ceil(upto * (L.P.length - 1)), P = L.P.slice(0, k + 1), N = L.N.slice(1, -1).filter((_, i) => (i + 1) / n <= upto + 1e-6); c.strokeStyle = MED.sat.c;
  if (!old) { c.globalAlpha = .3 * a; c.lineWidth = 1; for (const q of N) { project(q[0], q[1], 0, o1); if (!o1.v) continue; const { x, y } = o1; project(q[0], q[1], q[2], o1); c.beginPath(); c.moveTo(x, y); c.lineTo(o1.x, o1.y); c.stroke(); c.fillStyle = MED.sat.c; c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); } c.globalAlpha = .18 * a; c.lineWidth = 6; trace(c, P, 1); c.stroke(); }
  c.globalAlpha = (old ? .55 : .9) * a; c.lineWidth = 1.4; if (old) c.setLineDash([4, 6]); trace(c, P, 1); c.stroke(); c.setLineDash([]); for (const q of N) { project(q[0], q[1], q[2], o1); if (o1.v) sat(c, o1.x, o1.y, Math.max(9, Math.min(17, cam.k / 50))); } c.globalAlpha = 1;
}
function constellation(c, now) {
  SATB = null;
  const X = SAT.xyz, b = SAT.up; c.fillStyle = MED.sat.c; const q = Math.max(1.2, Math.min(2.2, cam.k / 300)), X0 = cam.cx - cam.k * cam.ox * cam.m, Y0 = cam.cy + cam.k * cam.oy * cam.m; // bright around the edge of the Earth, faint over it
  for (let i = 0; i < SAT.n; i++) { project(Math.atan2(X[i * 3 + 1], X[i * 3]) / RAD, Math.asin(X[i * 3 + 2] / SAT.r) / RAD, b, o1); c.globalAlpha = (S.pick ? .4 : 1) * (cam.m > .5 && Math.hypot(o1.x - X0, o1.y - Y0) > cam.k ? .75 : .13); if (o1.v && o1.x > 0 && o1.x < cam.w && o1.y > 0 && o1.y < cam.h) c.fillRect(o1.x - q / 2, o1.y - q / 2, q, q); } c.globalAlpha = 1;
  const L = R.live, h = R.hand, a = S.look && S.look !== 'sat' ? .18 : 1; if (!L || S.pick) return; if (h?.old) { chain(c, h.old, a * (1 - (h.fade || 0)), 1, true); chain(c, L, a, h.grow); } else chain(c, L, a);
  if (!h) { packet(c, L, S.t * L.ms / R.sat.ms, MED.sat.c, 1); c.font = `450 12.5px ${FONT}`; const s = 'simulated satellites, 550 km up', w = c.measureText(s).width, B = [...LAB.map(l => l.b), ...UI, ...hits.filter(q => q[0] === S.a || q[0] === S.b).map(q => [q[1] - 14, q[2] - 30, 28, 44])]; for (const [P, k] of [[L.P, 1], [R.light.P, 0], [R.best.P, 1], [R.glass.P, 0]]) { let u = null; for (const p of P) { project(p.lon, p.lat, p.alt * k, o1); if (!o1.v) { u = null; continue; } const m = Math.min(60, Math.ceil(u ? Math.hypot(o1.x - u[0], o1.y - u[1]) / 5 : 1) || 1); for (let j = 1; j <= m; j++) B.push([(u ? u[0] + (o1.x - u[0]) * j / m : o1.x) - 1, (u ? u[1] + (o1.y - u[1]) * j / m : o1.y) - 1, 2, 2]); u = [o1.x, o1.y]; } }
    for (const n of L.N.slice(1, -1)) { project(n[0], n[1], n[2], o1); if (!o1.v) continue; const X = o1.x, Y = o1.y, q = [[X - w / 2, Y - 15], [X + 18, Y + 4], [X - w - 18, Y + 4], [X - w / 2, Y + 24], [X - w - 14, Y - 9], [X + 14, Y + 17], [X + 14, Y - 9], [X - w - 14, Y + 17]].find(([x, y]) => x > 6 && x + w < cam.w - 6 && y > 14 && y < cam.h - 8 && !B.some(z => hit([x - 2, y - 11, w + 4, 15], z))); if (!q) continue; SATB = [q[0] - 4, q[1] - 14, w + 8, 20]; c.textAlign = 'left'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(5,22,40,.8)'; c.strokeText(s, ...q); c.fillStyle = '#ddd3ff'; c.fillText(s, ...q); break; } }
}
function ring(c, lon, lat, w, pts) { // a circle at angular distance w; on the flat map it stops where the drawn Earth ends
  const la = lat * RAD, lo = lon * RAD; let pen = 0, ld = 0; c.beginPath();
  for (let i = 0; i <= 160; i++) { const b = i / 160 * 2 * Math.PI, y = Math.asin(Math.sin(la) * Math.cos(w) + Math.cos(la) * Math.sin(w) * Math.cos(b)), x = lo + Math.atan2(Math.sin(b) * Math.sin(w) * Math.cos(la), Math.cos(w) - Math.sin(la) * Math.sin(y)); project(x / RAD, y / RAD, 0, o1); if (!o1.v || cam.m < .5 && (y < -1.1 || y > 1.46) || pen && split(ld)) { pen = 0; if (!o1.v || cam.m < .5 && (y < -1.1 || y > 1.46)) continue; } pen++ ? c.lineTo(o1.x, o1.y) : c.moveTo(o1.x, o1.y); ld = o1.d; if (pts) pts.push([o1.x, o1.y]); }
}
function drawFx(now) {
  const c = fx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, cam.w, cam.h); c.lineCap = c.lineJoin = 'round'; if (S.sats && S.mode === 'trade') constellation(c, now);
  const wet = !SCEN[S.sc].mw;
  if (S.mode === 'trade') {
   if (!S.pick) {
    const w = R.dead || R.clear; if (wet) rainOn(c, w, now);
    if (R.wish && !wishDead()) packet(c, R.wish, S.t, MED[R.wish.legs[0].m].c, 1, .6); packet(c, R.light, S.t, '#ffffff', 0); packet(c, R.glass, S.t, MED.fib.c, 0);
    if (R.best !== R.glass) { const l = R.best.legs[where(R.best, S.t).li]; packet(c, R.best, S.t, MED[l.E.hy ? 'mw' : l.m].c, 1); }
    if (S.t >= R.best.ms && S.arr) { const age = (now - S.arr) / 1000; project(...at(S.b), 0, o1); if (o1.v && age < 1.6) { const X = o1.x, Y = o1.y; c.globalAlpha = Math.max(0, 1 - age / .5); glow(c, X, Y, 72, '#ffffff'); for (let q = 0; q < 3; q++) { const u = Math.max(0, Math.min(1, (age - q * .16) / 1.1)); if (!u || u === 1) continue; c.globalAlpha = (1 - u) * .9; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(X, Y, 12 + 74 * u, 0, 7); c.stroke(); } c.globalAlpha = 1; } }
    if (R.best !== R.glass && S.t >= R.best.ms && S.t < R.glass.ms) { const p = where(R.glass, S.t); project(p.lon, p.lat, 0, o1); const left = R.glass.len * (1 - S.t / R.glass.ms); if (o1.v && left > 1 && o1.x > 0 && o1.x < cam.w && o1.y > 0 && o1.y < cam.h) pill(c, `Cable: ${kmf(left)} km to go`, o1.x, o1.y, MED.fib.c); }
    if (R.live && R.sat.ms < R.best.ms && S.t >= R.sat.ms) { const u = (S.t - R.sat.ms) / (R.T * .12); project(...at(S.b), 0, o1); if (o1.v && u < 1) { c.strokeStyle = MED.sat.c; c.lineWidth = 2; for (const q of [0, .3]) if (u > q) { c.globalAlpha = 1 - u; c.beginPath(); c.arc(o1.x, o1.y, 12 + 34 * (u - q), 0, 7); c.stroke(); } c.globalAlpha = 1; } }
   }
  } else if (S.mode === 'radio') { // all links at once, each looping at the same true relative speed: one millisecond takes a ninth of a second
    if (!calm) for (const r of R.air) { const E = r.legs[0].E; const L = E.geo * cam.k / RE; if (L > 35 && works(E, SCEN[S.sc])) packet(c, r, (S.rt / 110 + r.o) % (r.ms + 5), MED[E.hy ? 'fib' : E.m].c, 1, Math.min(1, L / 135)); }
  } else {
    const a = city[S.a], w = S.t * C / RE; for (const v of [w]) { if (v <= 0 || v >= Math.PI) continue; const pts = []; ring(c, a.lon, a.lat, v, pts); c.strokeStyle = '#fff'; c.globalAlpha = .95; c.lineWidth = 1.6; c.stroke(); if (v > .06 && v < 2.8) { const s = 'light', B = [...LAB.map(l => l.b), ...UI], m = pts.length, p = [.2, .28, .12, .7, .8, .5, .05, .4, .6, .9].map(f => pts[Math.floor(f * m)]).find(p => p && p[0] > 20 && p[0] < cam.w - 60 && p[1] > 20 && p[1] < cam.h - 20 && !B.some(b => hit([p[0] + 6, p[1] - 14, 36, 18], b))); if (p) { c.globalAlpha = 1; c.font = `italic 500 14px ${FONT}`; c.textAlign = 'left'; c.lineWidth = 4; c.strokeStyle = 'rgba(5,22,40,.82)'; c.strokeText(s, p[0] + 8, p[1]); c.fillStyle = '#fff'; c.fillText(s, p[0] + 8, p[1]); } } } c.globalAlpha = 1;
    for (const h of R.hits) { if (h.r.ms > S.t) continue; project(...at(h.id), 0, o1); if (!o1.v) continue; const age = S.t - h.r.ms, u = Math.min(1, age / (R.T * .1)), col = MED[h.kind].c; c.globalAlpha = .9; c.fillStyle = col; c.beginPath(); c.arc(o1.x, o1.y, 5, 0, 7); c.fill(); c.globalAlpha = 1 - u; c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(o1.x, o1.y, 5 + 26 * u, 0, 7); c.stroke(); c.globalAlpha = 1; }
  }
  if (S.pick) { project(...at(S.pick), 0, o1); if (o1.v) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(o1.x, o1.y, 15 + 3 * Math.sin(now / 260), 0, 7); c.stroke(); } }
  if (S.pick && S.ptr) { c.strokeStyle = '#fff'; c.setLineDash([3, 6]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(o1.x, o1.y); c.lineTo(...S.ptr); c.stroke(); c.setLineDash([]); }
  for (const l of LAB) { c.font = l.font; c.textAlign = 'left'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(5,22,40,.82)'; c.strokeText(l.n, l.x, l.y); c.fillStyle = l.col; c.fillText(l.n, l.x, l.y); }
  if (S.mode === 'trade' && !S.pick && S.t >= R.best.ms) { // the result, written at the city where the message has just arrived
    const l = LAB.find(q => q.end && q.id === S.b), h = hits.find(q => q[0] === S.b); if (!l || !h || !RES) return; const m = R.best.legs[R.best.legs.length - 1].m, { s, x, y } = RES; c.font = `600 15px ${FONT}`;
    c.lineWidth = 4; c.strokeStyle = 'rgba(5,22,40,.82)'; c.strokeText(s, x, y); c.fillStyle = { mw: '#ff9db8', hf: '#ffc997', fib: '#a9ddff' }[m]; c.fillText(s, x, y); }
}

// ---------- journey cross-sections, all on one time axis
let J = null;
const nice = T => [.05, .1, .2, .5, 1, 2, 5, 10, 20, 50].find(s => T / s <= 7.5) || 50;
const SLIM = 23;
function plan() { // lane positions: slim lines by default, the full cross-section on request
  const w = $('jbox').clientWidth, deep = S.deep, small = w < 560, stack = !deep && S.mode === 'trade' && w < 262, L = deep ? 10 : stack ? 4 : small ? 94 : 142, end = S.mode === 'shock' && !deep ? 100 : deep ? small ? 88 : 116 : stack ? 6 : small ? 122 + (R.T >= 99.9 ? 6 : 0) : 170, lanes = []; let y = deep ? 24 : 0; $('more').textContent = S.mode === 'shock' ? deep ? 'Fewer names' : 'More names' : deep ? 'Simple view' : 'Side view'; $('more').setAttribute('aria-expanded', deep); $('journey').classList.toggle('deep', deep);
  const add = (k, r, h) => { lanes.push({ k, r, y, h: deep || k === 'hits' ? h : stack ? 33 : SLIM }); y += lanes[lanes.length - 1].h; };
  if (S.mode === 'trade') { add('light', R.light, 27); if (R.sat) add('sat', R.sat, 41); if (R.wish) add('wish', R.wish, 88); for (const air of [R.dead, R.best !== R.glass && R.best]) if (air) add('air', air, air.legs.some(q => q.m !== 'fib') ? 88 : 66); add('glass', R.glass, small ? 84 : 72); } else add('hits', null, deep ? small ? 150 : 168 : 72);
  const T = R.T; J = { w, h: y + (deep ? 8 : 0), L: S.mode === 'shock' ? 10 : L, lanes, T, small, deep, stack, even: !calm }; J.end = w - end; J.at = (r, t) => J.deep || !J.even ? J.x(t) : J.L + Math.min(1, t / r.ms) * (J.end - J.L); J.x = ms => J.L + ms / T * (w - J.L - end); const hh = J.h;
  for (const v of [jcv, kcv]) { v.width = w * dpr; v.height = hh * dpr; v.style.width = w + 'px'; v.style.height = hh + 'px'; } $('jbox').style.height = hh + 'px'; $('hero').style.setProperty('--fh', $('foot').offsetHeight + 'px'); $('hero').style.setProperty('--sh', $('stage').offsetHeight + 'px');
}
const seaX = (r, a, b, f) => { for (let x = a; x <= b; x += 1.5) f(x, where(r, (x - J.L) / (J.x(r.ms) - J.L) * r.ms)); };
function drawJourney() {
  if (S.mode === 'radio') { J = null; $('hero').style.setProperty('--fh', $('foot').offsetHeight + 'px'); return; } plan(); const c = jx, { w, h, x } = J; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.lineJoin = c.lineCap = 'round'; c.textBaseline = 'alphabetic';
  if (!J.deep && S.mode === 'trade') { for (const l of J.lanes) laneSlim(c, l); return; }
  const st = nice(J.T); if (J.deep) { c.font = `450 13px ${FONT}`; c.fillStyle = '#9fc0d8'; c.strokeStyle = 'rgba(143,211,255,.13)'; c.lineWidth = 1; for (let t = 0; t <= J.T * 1.001; t += st) { const X = x(t), v = t; c.textAlign = t ? 'center' : 'left'; if (!J.small || Math.round(t / st) % 2 === 0) c.fillText(t ? (J.T < 1 ? Math.round(v * 1000) + ' µs' : +v.toFixed(2) + ' ms') : '0', X, 15); c.beginPath(); c.moveTo(X, 22); c.lineTo(X, h); c.stroke(); } } c.textAlign = 'left';
  for (const l of J.lanes) ({ light: laneLine, sat: laneSat, wish: laneAir, air: laneAir, glass: laneGlass, hits: laneHits })[l.k](c, l);
}
function laneName(l) { if (l.k === 'wish') return l.r.legs[0].m === 'hf' ? 'Shortwave' : 'Microwave'; if (l.k !== 'air') return { light: 'Light limit', sat: J.small ? 'Satellites' : 'Satellites (simulated)', glass: 'Cable' }[l.k]; const m = new Set(l.r.legs.map(q => q.m)); return m.has('fib') ? 'Radio + cable' : m.size > 1 ? 'Radio' : m.has('mw') ? 'Microwave' : 'Shortwave'; }
const blocked = r => { const mw = !SCEN[S.sc].mw && r.legs.some(l => l.m === 'mw' || l.E.hy), hf = !SCEN[S.sc].hf && r.legs.some(l => l.m === 'hf'); return mw && hf ? 'blocked' : mw ? 'rain blocks it' : 'storm blocks it'; };
function laneSlim(c, l) { // one thin line per medium, with the legs in their own colours; all lanes are equally long
  const r = l.r, y = l.y + (J.stack ? 25 : l.h / 2), ty = J.stack ? l.y + 13 : y + 4.5, dead = r === R.dead || l.k === 'wish' && wishDead(), X1 = J.at(r, r.ms); c.globalAlpha = dead ? .45 : 1; c.font = `500 13px ${FONT}`; c.fillStyle = '#c4d9e8'; c.fillText(laneName(l), 0, ty); c.lineWidth = 1.6;
  if (l.k === 'light') { c.strokeStyle = '#fff'; c.setLineDash([1.5, 5]); c.beginPath(); c.moveTo(J.L, y); c.lineTo(X1, y); c.stroke(); c.setLineDash([]); }
  else if (l.k === 'sat') { c.strokeStyle = MED.sat.c; c.beginPath(); c.moveTo(J.L, y); c.lineTo(X1, y); c.stroke(); const n = Math.max(1, Math.min(9, R.live ? R.live.sats : 5, Math.floor((X1 - J.L) / 50))); for (let i = 0; i < n; i++) sat(c, J.L + (X1 - J.L) * (i + .5) / n, y, 8); }
  else for (const q of r.legs) { const a = J.at(r, q.t0), b = J.at(r, q.t1); c.strokeStyle = MED[q.m].c; c.lineWidth = 1.8; if (l.k === 'wish') { c.lineWidth = 1.4; c.setLineDash([2, 4]); c.beginPath(); for (let x = a; x <= b; x += 1) { const Y = slimY(l, (x - J.L) / (X1 - J.L) * r.ms); x === a ? c.moveTo(x, Y) : c.lineTo(x, Y); } c.stroke(); c.setLineDash([]); continue; }
    if (q.m === 'hf') { c.beginPath(); for (let x = a; x <= b; x += 1) { const Y = slimY(l, (x - J.L) / (X1 - J.L) * r.ms); x === a ? c.moveTo(x, Y) : c.lineTo(x, Y); } c.stroke(); mast(c, a + 3, y + 7, 13); mast(c, b - 3, y + 7, 13); }
    else if (q.m === 'mw') { const n = Math.max(1, Math.min(q.hops, Math.floor((b - a) / 13))); c.lineWidth = 1.2; c.beginPath(); c.moveTo(a, y - 6); c.lineTo(b, y - 6); c.stroke(); for (let j = 0; j <= n; j++) tower(c, a + (b - a) * j / n, y + 7, 13); }
    else { c.beginPath(); c.moveTo(a, y + (l.k === 'air' ? 3 : 0)); c.lineTo(b, y + (l.k === 'air' ? 3 : 0)); c.stroke(); if (q.E.hy) { c.strokeStyle = MED.mw.c; c.setLineDash([6, 9]); c.stroke(); c.setLineDash([]); } } }
  const p = l.k === 'sat' || l.k === 'wish' ? 'in theory ' : pre(r), [n, u] = num(up(r)), d = !J.small && r === R.best && S.air && S.sc !== 'clear' ? r.ms - R.clear.ms : 0, dg = r.ms < 9.995 ? 2 : 1, soft = `450 13px ${FONT}`;
  const parts = dead ? [[l.k === 'wish' ? SCEN[S.sc].hf ? 'rain blocks it' : 'storm blocks it' : blocked(r), soft, '#b7d0e2']] : [[p, soft, '#b7d0e2'], [n + ' ', `650 13.5px ${FONT}`, '#fff'], [u, soft, '#b7d0e2'], [d > .05 ? '  +' + (d < .995 ? fmt(d) : (R.clear.lim && !rough(R.clear) && !rough(r) ? Math.floor(d * 10 ** dg + 1e-6) / 10 ** dg : d).toFixed(dg)) : '', `600 13px ${FONT}`, '#ffd08a']]; // the last part is what the weather costs
  let X = X1 + 12; if (J.stack) { X = J.w; for (const [t, f] of parts) { c.font = f; X -= c.measureText(t).width; } } c.globalAlpha = dead ? .9 : 1; for (const [t, f, col] of parts) { c.font = f; c.fillStyle = col; c.fillText(t, X, ty); X += c.measureText(t).width; } c.globalAlpha = 1;
}
function slimY(l, t) { const y = l.y + (J.stack ? 25 : l.h / 2); if (l.k !== 'air' && l.k !== 'wish') return y; const q = where(l.r, t), g = l.r.legs[q.li]; return g.m === 'mw' ? y - 6 : g.m === 'fib' ? y + 3 : y + 3 - 11 * Math.abs(Math.sin(Math.PI * (q.f * g.hops % 1))) ** .7; }
function flag(c, l, y, dead, min = 0) { const X = Math.max(min, J.x(l.r.ms) + 10), [n, u] = num(up(l.r)); c.textAlign = 'left'; c.fillStyle = dead ? '#7f9bb1' : '#fff'; c.font = `600 17px ${FONT}`; c.fillText(n, X, y); const q = c.measureText(n).width; c.font = `450 13px ${FONT}`; c.fillStyle = '#b7d0e2'; c.fillText(u, X + q + 4, y); if (pre(l.r)) c.fillText(pre(l.r).trim(), X, y - 17); }
function laneLine(c, l) {
  const y = l.y + 22; c.strokeStyle = '#fff'; c.lineWidth = 2; c.globalAlpha = .9; c.beginPath(); c.moveTo(J.L, y); c.lineTo(J.x(l.r.ms), y); c.stroke(); c.globalAlpha = 1; c.font = `500 13px ${FONT}`; c.fillStyle = '#e6f2fb'; c.fillText('Light limit, shortest path', J.L, y - 8); flag(c, l, y + 7, false, J.L + c.measureText('Light limit, shortest path').width + 12);
}
function satY(l, t) { const f = t / l.r.ms, u = Math.min(.24, 700 / l.r.len), a = l.y + 27, b = l.y + l.h - 6; return f < u ? b - (b - a) * f / u : f > 1 - u ? b - (b - a) * (1 - f) / u : a; }
function laneSat(c, l) {
  const r = l.r, X = J.x(r.ms), u = Math.min(.24, 700 / r.len), a = l.y + 27, b = l.y + l.h - 6; c.font = `500 13px ${FONT}`; c.fillStyle = '#e6f2fb'; c.fillText(J.small ? 'Laser satellites (simulated)' : 'Laser satellites (simulated), travel time only', J.L, l.y + 15);
  c.strokeStyle = MED.sat.c; c.lineWidth = 1.6; c.beginPath(); c.moveTo(J.L, b); c.lineTo(J.x(r.ms * u), a); c.lineTo(J.x(r.ms * (1 - u)), a); c.lineTo(X, b); c.stroke(); const n = Math.max(1, Math.round(r.len * (1 - 2 * u) / 1900)); for (let i = 0; i <= n; i++) sat(c, J.x(r.ms * (u + (1 - 2 * u) * i / n)), a, 12);
  flag(c, l, b);
}
function wash(c, x0, y0, w, h, a, b) { const g = c.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x0, y0, w, h); }
function tag(c, text, x, y, col) { const w = c.measureText(text).width; c.fillStyle = 'rgba(6,26,48,.72)'; c.beginPath(); c.roundRect(x - w / 2 - 7, y - 14, w + 14, 20, 5); c.fill(); c.fillStyle = col; c.textAlign = 'center'; c.fillText(text, x, y + 1); c.textAlign = 'left'; }
function ease(G, sea) { // let the land rise from the shore instead of standing as a wall
  const n = G.length, d = new Float32Array(n); let q = 99; for (let i = 0; i < n; i++) d[i] = q = G[i][2] ? q + 1 : 0; q = 99; for (let i = n - 1; i >= 0; i--) { q = G[i][2] ? q + 1 : 0; d[i] = Math.min(d[i], q); }
  const h = G.map((g, i) => g[2] ? (sea - g[1]) * Math.min(1, Math.sqrt(d[i] / 14)) : 0); for (let i = 0; i < n; i++) if (G[i][2]) { let s = 0, k = 0; for (let j = -3; j <= 3; j++) if (h[i + j] !== undefined) { s += h[i + j]; k++; } G[i][1] = sea - s / k; }
}
function laneAir(c, l) {
  const r = l.r, dead = r === R.dead || l.k === 'wish' && wishDead(), X0 = J.L, X1 = J.x(r.ms), top = l.y + 26, base = l.y + l.h - 14; c.globalAlpha = dead ? .6 : 1; l.top = top; l.base = base;
  c.font = `500 13px ${FONT}`; c.fillStyle = '#e6f2fb'; const used = [...new Set(r.legs.map(q => q.m))].filter(m => m !== 'fib').map(m => MED[m].n.toLowerCase()); c.fillText(l.k === 'wish' ? `${laneName(l)}, in theory${dead ? SCEN[S.sc].hf ? ': rain blocks it' : ': storm blocks it' : ''}` : dead ? 'Radio path: ' + blocked(r) : used.length ? r.legs.reduce((q, g) => q + (g.m === 'fib' ? g.ms : 0), 0) > r.ms * .5 ? J.small ? 'Mostly cable, with ' + used.map(t => t.replace(/microwave | radio/g, '')).join(' and ') : `Mostly cable, with ${used.join(' and ')} for ${fmt(r.legs.reduce((q, g) => q + (g.m !== 'fib' ? g.ms : 0), 0))}` : r.legs.some(q => q.m === 'fib') ? (t => t[0].toUpperCase() + t.slice(1))(r.legs.map(q => q.m === 'fib' ? 'cable' : MED[q.m].n.toLowerCase()).filter((v, i, z) => v !== z[i - 1]).join(', then ')) : 'By ' + used.join(', then ') : mixed(r.legs.find(q => q.E.hy)?.E), X0, l.y + 16);
  c.save(); c.beginPath(); c.roundRect(X0, top, X1 - X0, l.h - 28, 4); c.clip(); wash(c, X0, top, X1 - X0, l.h, '#0d2f4d', '#123e60');
  // land and sea below
  const G = l.g = []; seaX(r, X0, X1, (x, p) => { const land = relief.land(p.lon, p.lat), m = land ? Math.max(0, relief.metres(p.lon, p.lat)) : 0; G.push([x, land ? base - 3 - Math.min(17, Math.sqrt(m) * .36) : base, land]); });
  ease(G, base);
  c.fillStyle = '#1f6d93'; c.fillRect(X0, base, X1 - X0, 20); c.fillStyle = '#48697f'; let on = false; c.beginPath(); for (const [x, y, land] of G) { if (land && !on) { c.moveTo(x, base + 20); on = true; } if (land) c.lineTo(x, y); if (!land && on) { c.lineTo(x, base + 20); on = false; } } if (on) c.lineTo(X1, base + 20); c.fill();
  l.gy = x => G[Math.max(0, Math.min(G.length - 1, Math.round((x - X0) / 1.5)))]?.[1] ?? base;
  r.legs.forEach((q, i) => { const a = J.x(q.t0), b = J.x(q.t1);
    if (q.m === 'hf') { wash(c, a, top, b - a, 20, 'rgba(255,184,119,.62)', 'rgba(255,184,119,0)'); c.strokeStyle = MED.hf.c; c.lineWidth = 2; c.beginPath(); for (let x = a; x <= b; x += 1) { const y = airY(l, (x - X0) / (X1 - X0) * r.ms); x === a ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); mast(c, a + 5, l.gy(a + 5), 22); mast(c, b - 5, l.gy(b - 5), 22); c.font = `450 13px ${FONT}`; const s = 'upper layer of the ionosphere, about 300 km up', w = c.measureText(s).width, hop = (b - a) / q.hops; if (hop > w + 40) tag(c, s, a + hop / 2, top + 27, '#ffe3c6');
      if (q.hops > 1 && hop > 90) { const p = where(r, q.t0 + q.ms / q.hops); c.font = `450 12px ${FONT}`; c.fillStyle = '#ffe3c6'; c.textAlign = 'center'; c.fillText(relief.land(p.lon, p.lat) ? 'bounces off the ground' : 'bounces off the sea', a + hop, base + 10); c.textAlign = 'left'; } }
    if (q.m === 'mw') { const hop = (b - a) / q.hops, s = Math.max(1, Math.ceil(15 / hop)), n = Math.max(1, Math.floor(q.hops / s)); c.strokeStyle = MED.mw.c; c.lineWidth = 1.6; c.beginPath(); for (let j = 0; j <= n; j++) { const x = a + (b - a) * j / n; j ? c.lineTo(x, l.gy(x) - 23) : c.moveTo(x, l.gy(x) - 23); } c.stroke(); for (let j = 0; j <= n; j++) { const x = a + (b - a) * j / n; tower(c, x, l.gy(x), 24); } }
    if (q.m === 'fib') { c.strokeStyle = MED.fib.c; c.lineWidth = 2; c.beginPath(); for (let x = a; x <= b; x += 2) { const y = l.gy(x) + 6; x === a ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); if (q.E.hy) { c.strokeStyle = MED.mw.c; c.setLineDash([6, 12]); c.stroke(); c.setLineDash([]); } } });
  c.restore(); rack(c, X0 + 1, l.gy(X0) - 1, 17); rack(c, X1 - 1, l.gy(X1) - 1, 17); c.globalAlpha = 1; flag(c, l, base + 2, dead);
}
function airY(l, t) { const q = where(l.r, t), g = l.r.legs[q.li], x = J.x(t), gy = g.m === 'hf' ? l.gy(J.x(g.t0) + 5) * (1 - q.f) + l.gy(J.x(g.t1) - 5) * q.f : l.gy(x); if (g.m === 'mw') return gy - 23; if (g.m === 'fib') return gy + 6; const s = Math.abs(Math.sin(Math.PI * (q.f * g.hops % 1))); return gy - 4 - (gy - 4 - (l.top + 9)) * Math.min(1, s ** .62); }
function laneGlass(c, l) {
  const r = l.r, X0 = J.L, X1 = J.x(r.ms), sea = l.y + 40, deep = l.y + l.h - 12; l.pts = [];
  c.font = `500 13px ${FONT}`; c.fillStyle = '#e6f2fb'; c.fillText('By fiber-optic cable', X0, l.y + 17); const G = []; seaX(r, X0, X1, (x, p) => { const land = relief.land(p.lon, p.lat), m = relief.metres(p.lon, p.lat); G.push([x, land ? sea - 2 - Math.min(13, Math.sqrt(Math.max(0, m)) * .28) : sea + 5 + Math.sqrt(Math.max(0, -m) / 7000) * (deep - sea - 8), land]); });
  const D = G.map((g, i) => { let s = 0, n = 0; for (let j = -2; j <= 2; j++) if (G[i + j]) { s += G[i + j][1]; n++; } return [g[0], s / n, g[2]]; });
  c.save(); c.beginPath(); c.roundRect(X0, l.y + 24, X1 - X0, l.h - 26, 4); c.clip(); wash(c, X0, l.y + 24, X1 - X0, 18, '#0d2f4d', '#123e60'); wash(c, X0, sea, X1 - X0, deep - sea + 10, '#1f7aa3', '#0b2f50');
  c.fillStyle = '#3d5d74'; c.beginPath(); c.moveTo(X0, l.y + l.h); for (const [x, y] of D) c.lineTo(x, y); c.lineTo(X1, l.y + l.h); c.fill();
  c.strokeStyle = 'rgba(210,240,255,.7)'; c.lineWidth = 1; c.beginPath(); let pen = 0; for (const [x, , land] of D) { if (land) { pen = 0; continue; } pen++ ? c.lineTo(x, sea) : c.moveTo(x, sea); } c.stroke();
  const Y = (y, land) => land ? y + 5 : y - 1; c.strokeStyle = MED.fib.c; c.lineWidth = 6; c.globalAlpha = .25; c.beginPath(); D.forEach(([x, y, q], i) => i ? c.lineTo(x, Y(y, q)) : c.moveTo(x, Y(y, q))); c.stroke(); c.globalAlpha = 1; c.lineWidth = 2.2; c.stroke();
  c.fillStyle = '#fff'; const rep = Math.max(16, (X1 - X0) * 75 / r.len); let nx0 = X0 + rep; for (const [x, y, q] of D) if (!q && x >= nx0) { c.beginPath(); c.arc(x, Y(y, q), 1.7, 0, 7); c.fill(); nx0 = x + rep; } c.restore();
  let was = D[0]?.[2]; for (const [x, , q] of D) { if (q !== was && x - X0 > 6 && X1 - x > 6) { c.fillStyle = '#071d33'; c.strokeStyle = MED.fib.c; c.lineWidth = 1.6; c.beginPath(); c.rect(x - 4, sea - 9, 8, 8); c.fill(); c.stroke(); } was = q; }
  l.yy = x => { const d = D[Math.max(0, Math.min(D.length - 1, Math.round((x - X0) / 1.5)))]; return d ? Y(d[1], d[2]) : sea; };
  const deepest = Math.max(0, ...r.P.map(p => -relief.metres(p.lon, p.lat))); if (deepest > 900 && X1 - X0 > 300) { const i = D.reduce((m, d, j) => d[1] > D[m][1] ? j : m, 0), px = Math.max(X0 + 70, Math.min(X1 - 70, D[i][0])); c.font = `450 12px ${FONT}`; c.fillStyle = '#dff1fc'; c.textAlign = 'center'; c.fillText(`${(deepest / 1000).toFixed(1)} km deep`, px, l.y + l.h - 5); c.textAlign = 'left'; }
  rack(c, X0 + 1, D[0][1] - 2, 17); rack(c, X1 - 1, D[D.length - 1][1] - 2, 17); flag(c, l, deep - 6);
}
function laneHits(c, l) { // arrival timeline for the shockwave
  const y = l.y + l.h - 22, max = Math.floor((l.h - 34) / 17), rows = [], names = []; c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(J.L, y); c.lineTo(J.x(J.T), y); c.stroke(); if (!J.deep) { let st = nice(J.T); while (J.x(st) - J.x(0) < 56) st *= 2; c.font = `450 12.5px ${FONT}`; c.fillStyle = '#9fc0d8'; for (let t = 0; t <= J.T; t += st) { c.textAlign = t ? 'center' : 'left'; c.fillText(t ? t + ' ms' : '0', J.x(t), y + 18); } c.textAlign = 'left'; } c.font = `500 13px ${FONT}`;
  for (const h of [...R.hits].sort((p, q) => city[p.id].tier - city[q.id].tier || p.r.ms - q.r.ms)) { // the big hubs get their names first
    const X = J.x(h.r.ms), n = city[h.id].n, w = c.measureText(n).width; let k = 0; while (k < max && (rows[k] ??= []).some(([a, z]) => X + w + 8 > a && X - 4 < z)) k++; h.x = X; h.y = y; if (k < max) { rows[k].push([X, X + w + 4]); names.push([n, X + 3, y - 8 - k * 17]); }
    c.strokeStyle = MED[h.kind].c; c.globalAlpha = k < max ? .6 : .25; c.lineWidth = 1; c.beginPath(); c.moveTo(X, y); c.lineTo(X, y - 12 - Math.min(k, max) * 17); c.stroke(); c.globalAlpha = 1; c.fillStyle = MED[h.kind].c; c.beginPath(); c.arc(X, y, 3.5, 0, 7); c.fill(); }
  c.lineWidth = 4; c.strokeStyle = 'rgba(5,22,41,.95)'; c.fillStyle = '#e6f2fb'; for (const n of names) c.strokeText(...n); for (const n of names) c.fillText(...n);
}
function drawJfx() {
  const c = kx, { w, h, x } = J; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); const X = x(Math.min(S.t, J.T)); if (S.t <= J.T && (J.deep || !J.lanes[0].r)) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(X, J.deep ? 22 : 0); c.lineTo(X, h); c.stroke(); }
  const now = performance.now();
  for (const l of J.lanes) {
    if (l.k === 'hits') { for (const q of R.hits) if (q.r.ms <= S.t) glow(c, q.x, q.y, 11, MED[q.kind].c); continue; }
    const t = Math.min(S.t, l.r.ms), px = J.at(l.r, t), dead = l.r === R.dead || l.k === 'wish' && wishDead(), yf = !J.deep ? s => slimY(l, s) : l.k === 'air' || l.k === 'wish' ? s => airY(l, s) : l.k === 'glass' ? s => l.yy(x(s)) : l.k === 'sat' ? s => satY(l, s) : () => l.y + 22, col = s => l.k === 'light' ? '#ffffff' : l.k === 'sat' ? MED.sat.c : (g => MED[g.E.hy ? 'mw' : g.m].c)(l.r.legs[where(l.r, s).li]);
    if (l.k === 'air' && J.deep) { if (!SCEN[S.sc].mw) for (const g of (dead ? l.r : R.dead || l.r).legs) if (g.m === 'mw' && dead) { c.strokeStyle = 'rgba(200,230,255,.8)'; c.lineWidth = 1; c.beginPath(); const a = x(g.t0), b = x(g.t1); for (let i = 0; i < (b - a) / 5; i++) { const f = (now / 500 + i * .37) % 1, X = a + (i * 5.3) % (b - a), Y = l.top + f * (l.base - l.top - 6); c.moveTo(X, Y); c.lineTo(X - 2, Y + 7); } c.stroke(); }
      if (!SCEN[S.sc].hf && dead) for (const g of l.r.legs) if (g.m === 'hf') { const a = x(g.t0), b = x(g.t1); for (let q = 0; q < 3; q++) { c.strokeStyle = ['#ff5c8a', '#cfc2ff', '#ffb877'][q]; c.globalAlpha = .5; c.lineWidth = 2; c.beginPath(); for (let X = a; X <= b; X += 5) { const Y = l.top + 8 + q * 4 + 5 * Math.sin(X * .07 + now / 240 + q * 2) * Math.sin(X * .023 + now / 700); X === a ? c.moveTo(X, Y) : c.lineTo(X, Y); } c.stroke(); } c.globalAlpha = 1; } }
    if (dead) continue; const n = 22, span = (J.deep ? J.T : l.r.ms) * .07; let p = null; for (let i = 0; i <= n; i++) { const s = t - span * (1 - i / n); if (s < 0) continue; const q = [J.at(l.r, s), yf(s)]; if (p) { c.globalAlpha = (i / n) ** 2; c.strokeStyle = col(s); c.lineWidth = 1 + (J.deep ? 4 : 2.5) * i / n; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); } p = q; } c.globalAlpha = 1; const Y = yf(t); glow(c, px, Y, J.deep ? 15 : 11, col(t)); c.fillStyle = '#fff'; c.beginPath(); c.arc(px, Y, J.deep ? 3.8 : 3, 0, 7); c.fill();
  }
}

// ---------- card
const bar = (r, T) => r.legs.map(l => `<i style="width:${l.ms / T * 100}%;background:${l.E.hy ? HY : MED[l.m].c}"></i>`).join('');
const nyDst = () => { const f = z => +new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', hour12: false }).format(new Date()) % 24; return (f('UTC') - f('America/New_York') + 24) % 24 === 4; };
function clock(c) { // is the market open by its usual timetable? Holidays are not known here
  const on = c.dst && nyDst() ? c.dst : [c.open, c.next && new Date().toISOString().slice(0, 10) >= c.next[0] ? c.next[1] : c.close], days = c.days || 'Mon Tue Wed Thu Fri', L = c.lunch, ses = c.ses || (c.open ? L ? [[days, on[0], L[0]], [days, L[1], on[1]]] : [[days, ...on]] : []);
  let now = '', open = false; try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: c.tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()).map(q => [q.type, q.value])), t = p.hour + ':' + p.minute; now = `${p.weekday} ${t}`; open = ses.some(([d, a, b]) => d.includes(p.weekday) && t >= a && t < b); } catch { /* no time zone data: the hours are shown without the clock */ }
  return { now, open, says: c.says || (c.days ? 'Sunday to Thursday ' : '') + (L ? `${on[0]} to ${L[0]} and ${L[1]} to ${on[1]}` : `${on[0]} to ${on[1]}`), has: ses.length > 0 };
}
function endBlock(id) {
  const c = city[id], t = clock(c), li = (h, v) => v && v.length ? `<dt>${h}</dt><dd>${v.map(esc).join(', ')}</dd>` : '', src = window.FACTS?.city?.[id];
  return `<section class="end"><h4>${esc(c.n)}</h4><p class="clk">${esc(t.now)} local time${t.has ? `. ${esc(c.mk)}: ${t.open ? '<b>open now</b>' : 'closed now'}. Hours: ${esc(t.says)}.` : ''}${c.more ? ' ' + esc(c.more) : ''}</p>${c.dc?.length ? '<p class="dt">Exchanges and their data centers</p>' : ''}${(c.dc || []).map(d => `<div class="dc">${ico('rack')}<div><b>${esc(d[0])}</b><span>${esc(d[1])}</span></div></div>`).join('')}<dl>${li('Some firms with an office here', c.firms)}</dl>${src ? `<details class="csrc"><summary>Sources for ${esc(c.n)}</summary>${src.map(([h, ids]) => `<p><b>${esc(h)}</b> ${cites(ids)}</p>`).join('')}</details>` : ''}</section>`;
}
const ICO = { clear: 'sun', rain: 'rain', storm: 'flare', both: 'both' };
const SHORT = { clear: 'Clear sky', rain: 'Heavy rain', storm: 'Solar storm', both: 'Both at once' };
const ways = all => `<fieldset class="scen"><legend>Weather</legend>${all}<p>Worst case: rain blocks every tower, and a solar storm blocks all shortwave.</p></fieldset>`;
function why(short) { // what the chosen weather does to this pair
  const c = R.clear, b = R.best, w = S.sc, far = route(S.b, S.a, 'clear'), back = `${esc(city[S.b].n)} to ${esc(city[S.a].n)}`; if (!S.air) return 'Radio is off, so only cables are left. Rain and solar storms don’t disturb the light inside them.'; if (w === 'clear') return ''; const ab = `${esc(city[S.a].n)} to ${esc(city[S.b].n)}`;
  const slow = (p, q) => { const d = q.ms - p.ms, n = q.ms < 9.995 ? 2 : 1, say = v => q.ms < .995 ? fmt(v) : v.toFixed(n) + ' ms'; return rough(p) || rough(q) || q.lim ? (q.lim && !rough(q) && !p.lim ? 'up to ' : 'about ') + say(d) : p.lim ? 'at least ' + say(Math.floor(d * 10 ** n + 1e-6) / 10 ** n) : say(d); }; // the first time may be an upper limit: then the loss is at least this
  const other = !works({ m: 'hf' }, SCEN[w]) && far.legs.some(l => l.m === 'hf') ? route(S.b, S.a, w) : null, turn = other && other.ms - far.ms > .05 ? ` From ${back} the message now takes ${slow(far, other)} longer.` : '';
  if (!R.dead) { if (w === 'rain') return c.legs.some(l => l.m === 'hf') ? 'Nothing changes. Shortwave passes through rain, because its waves are far longer than a raindrop.' : 'Nothing changes. Rain doesn’t disturb the light in a cable.';
    return turn ? short ? `No change. We know of no working shortwave link from ${ab}. The return trip now takes ${slow(far, other)} longer.` : `Nothing changes. We know of no working shortwave link from ${ab}.${turn}` : c.air ? 'Nothing changes. A solar storm blocks shortwave, and this route uses none.' : 'Nothing changes. Weather doesn’t disturb the light in a cable.'; }
  const mw = !SCEN[w].mw && c.legs.some(l => l.m === 'mw' || l.E.hy), hf = !SCEN[w].hf && c.legs.some(l => l.m === 'hf'), thru = !hf && b.legs.some(l => l.m === 'hf'), d = b.ms - c.ms, sure = c.legs.some(l => l.m === 'mw' || l.E.hy === 1), s = d < .05 ? 'almost as fast as before' : `${slow(c, b)} slower`, say = mw && hf ? 'Rain blocks the towers and the storm blocks shortwave' : mw ? thru ? 'Rain blocks the towers, but shortwave gets through' : sure ? 'Heavy rain blocks the towers' : 'This line probably uses towers, and heavy rain blocks them' : 'The solar storm blocks shortwave', first = short ? say : `<a href="#weather">${say}</a>`;
  return short ? `${first}. ${b.air ? thru ? 'The message is' : 'A mix of radio and cable is' : 'Cable is'} ${d < .05 ? 'almost as fast' : s}.` : `${first}. The message now goes ${path(b)}, ${s}.`;
}
const detBtn = () => `<button type="button" id="det" aria-expanded="${S.det}">${S.det ? 'Show less' : S.mode === 'shock' ? 'All arrival times' : S.mode === 'radio' ? 'All links and times' : 'Details and sources'}</button>`;
function narrow(r) { // a chain can carry no more than its narrowest link
  const l = r.legs.map(l => [bits(l.E), l]).filter(q => q[0]).sort((p, q) => p[0] - q[0])[0]; if (!l || r.legs.some(q => !bits(q.E) && (q.m !== 'fib' || q.E.hy || l[1].m === 'fib' && !l[1].E.hy))) return ''; if (r.legs.length < 2) return '';
  return `<p class="q nar">The link with the lowest bandwidth limits the whole route: ${esc(cityName(l[1].from))} to ${esc(cityName(l[1].to))}, ${rate(l[1].E)}.</p>`;
}
function hours() { // a shortwave link that is open for only a part of the day
  const l = R.best.legs.find(l => l.E.hrs); if (!l) return ''; const r = route(S.a, S.b, S.sc === 'rain' ? 'both' : 'storm'); return ` The shortwave link runs only part of the day, about ${l.E.hrs} hours in its operator’s example. At other times the message needs ${tm(r)}.`;
}
function card() {
  $('wx').innerHTML = Object.keys(SCEN).map(k => { const r = S.mode === 'trade' ? route(S.a, S.b, S.air ? k : 'both') : null; return `<button type="button" data-k="${k}" aria-pressed="${k === S.sc}"><span>${ico(ICO[k])}${{ clear: 'Clear', rain: 'Rain', storm: 'Solar storm', both: 'Both' }[k]}</span>${r ? `<b>${{ about: '~', under: '&lt;' }[pre(r).trim()] || ''}${num(up(r)).join(' ')}</b>` : ''}</button>`; }).join('');
  $('card').classList.toggle('open', S.det); if (S.mode === 'shock') return shockCard(); if (S.mode === 'radio') return radioCard();
  const all = Object.keys(SCEN).map(k => [k, route(S.a, S.b, S.air ? k : 'both')]), T = Math.max(...all.map(q => q[1].ms)), best = R.best, note = noteOf(S.a, S.b), net = ordinary(S.a, S.b), [n, u] = num(up(best)), save = R.glass.ms - best.ms, rv = route(S.b, S.a, wx()), trip = { ms: best.ms + rv.ms, est: rough(best) || rough(rv), lim: best.lim || rv.lim }, dream = ideal(S.a, S.b);
  const cap = t => t[0].toUpperCase() + t.slice(1), way = cap(byWay(best)), w = why(); // under the number: what carries it and how far ahead, always about two lines, so that the weather rows below stay where they are
  const by = `${best.legs.some(l => l.E.hy) ? way : way.replace(/microwave|shortwave|cable/gi, k => `<b class="${{ m: 'mw', s: 'hf', c: 'fib' }[k[0].toLowerCase()]}">${k}</b>`)}${best.air ? `, ${lead(best, R.glass, save).replace(/ (?=[mµ]s$)/, '&nbsp;')} faster than the best cable` : ' all the way'}.`;
  const more = [w || (best.air && best.legs.length > 1 ? `${cap(path(best))}.` : ''), !w && best.air && best.legs.some(l => l.m !== 'fib') ? `Light in glass fiber is <a href="#media">a third slower than radio</a>${R.glass.len > best.len ? ', and the cable takes a longer path' : ''}.` : '', hours().trim(), S.sc === 'clear' && [S.a, S.b].includes('lax') && !['sfo', 'sea'].includes(S.a) && !['sfo', 'sea'].includes(S.b) ? 'We found no radio link on sale from California.' : ''].filter(Boolean).join(' ');
  $('card').innerHTML = `
  <div class="lead"><p class="big">${pre(best) ? `<i>${pre(best).trim()}</i> ` : ''}<b>${n}</b> ${u} one way</p><p class="by">${by}</p></div>
  ${ways(`${all.map(([k, r]) => `<label class="row"><input type="radio" name="sc" id="sc-${k}" value="${k}" ${k === S.sc ? 'checked' : ''}>${ico(ICO[k])}<span>${SHORT[k]}</span><b>${tm(r)}</b><em>${bar(r, T)}</em></label>`).join('')}`)}
  <div class="lead say">${more ? `<p>${more}</p>` : ''}<p>Light needs about ${fmt(R.light.ms)} for the shortest path of ${kmf(R.light.len)} km, and no signal can be faster.${R.sat && R.sat.ms < best.ms ? ` <span class="s">In <a href="#space">our simulation</a>, laser satellites need ${fmt(R.sat.ms)}, not counting the delay of real equipment.</span>` : ''}${R.sat && R.sat.ms > R.light.ms * 1.4 ? ` <span class="s">${R.light.len < 2500 ? 'On a route this short, a satellite signal spends much of its time going up 550 km and coming back down.' : 'The shortest path crosses the far north, where none of the simulated satellites flies, so a satellite signal takes a long detour.'}</span>` : ''}</p></div>
  <div class="deep"><h2 class="sr">Route details</h2><h3 tabindex="-1">Route</h3><ol class="legs">${best.legs.map(l => { const E = l.E, t = E.towers; return `<li>${ico(MI[l.m], MED[l.m].c)}<div><b>${esc(place(l.from))} to ${esc(place(l.to))}</b>${E.op ? `<p>${esc(E.op)}</p>` : ''}${E.hy ? `<p class="q">${mixed(E)}.</p>` : l.m === 'fib' ? '' : `<p class="q">${MED[l.m].n}, ${kmf(l.len)} km${t ? `, about ${t} towers` : ''}${l.m === 'hf' ? `, drawn as ${l.hops} hops` : ''}.</p>`}</div><b class="t">${pre(E)}${fmt(l.ms)}</b>${prov(E, 1)}</li>`; }).join('')}</ol>${best.legs.length > 1 ? `<p class="total"><span>${best.legs.map(l => l.ms < .995 ? l.ms.toFixed(2) : fmt(l.ms).replace(' ms', '')).join(' + ')} =</span> <b>${tm(best)}</b></p>` : ''}${narrow(best)}
  <p class="note">${rough(best) ? best.est ? '“About” means that all or part of this time is calculated, quoted or measured on an ordinary network. ' : '“About” means that we added up the times of several links. ' : ''}${best.legs.length > 1 ? 'The steps are rounded, so they may not add up exactly. ' : ''}There and back takes ${tm(trip)}.${note ? ` ${esc(note[0])} ${srcs(note[1])}` : ''}</p>
  <h3>Alternatives</h3><ul class="alt">
    ${best.air ? `<li>${ico('cable', MED.fib.c)}<span>Best cable route</span><b>${tm(R.glass)}</b></li>` : ''}
    ${dream ? `<li>${ico(dream.k === 'mw' ? 'tower' : 'wave', MED[dream.k].c)}<span>${dream.say}</span><b>about ${fmt(dream.ms)}</b></li>` : ''}
    ${R.sat ? `<li>${ico('sat', MED.sat.c)}<span>Laser satellites (simulated), travel time only. It varies from ${fmt(R.sat.lo)} to ${fmt(R.sat.hi)} as the satellites move. ${R.sat.grid > R.sat.ms * 1.08 ? `If their lasers always point at the same four neighbors, it’s about ${fmt(R.sat.grid)}. ` : ''}</span><b>${fmt(R.sat.ms)}</b></li>` : ''}
    <li>${ico('hollow', '#8fd3ff')}<span>The same cable route in hollow-core fiber, in theory.</span><b>${fmt(R.glass.len / (C * .997))}</b></li>
    ${net ? `<li>${ico('web')}<span>An ordinary carrier or cloud network, measured. ${net[2] ? esc(net[2]) + '. ' : ''}${srcs(net[1])}</span><b>${fmt(net[0] / 2)}</b></li>` : ''}</ul>
  <h3>Cities</h3><div class="ends">${endBlock(S.a)}${endBlock(S.b)}</div></div>${detBtn()}`;
}
const dreams = {};
function ideal(a, b) { // the best a radio link could do where none works today, and what is known about one
  const key = a + b; if (key in dreams) return dreams[key]; if (!relief.c) return null; const d = km(at(a), at(b)), same = m => (adj[a] || []).some(([v, E]) => v === b && E.m === m), known = (m, st) => (DATA.air || []).find(q => q.k === m && st.includes(q.st || 'live') && (q.a === a && q.b === b || q.a === b && q.b === a && !(m === 'hf' && q.st === 'planned') || q.name === `${city[a].n} to ${city[b].n}` || q.name === `${city[b].n} to ${city[a].n}`)); let gap = 0, run = 0; const g = gc(at(a), at(b), Math.ceil(d / 8)); for (const p of g) { run = relief.land(...p) ? 0 : run + d / g.length; gap = Math.max(gap, run); }
  if (gap < 90) { if (same('mw')) return dreams[key] = null; const o = known('mw', ['gone']), x = known('mw', ['never']), n = known('mw', ['seen']); return dreams[key] = { k: 'mw', ms: d * 1.015 / AIR, say: 'A straight line of towers, in theory. ' + (o ? o.say || 'A real line worked here once, but its operator no longer lists it.' : x ? 'One was announced, but we didn’t find it in service.' : n ? 'A tower owner says it helped build one, but names no operator.' : 'We found no public record of a complete line.') }; }
  if (d <= 1500 || same('hf')) return dreams[key] = null; const p = known('hf', ['planned']), w = (adj[b] || []).some(([v, E]) => v === a && E.m === 'hf');
  return dreams[key] = { k: 'hf', ms: d * 1.044 / AIR, say: 'A direct shortwave link, in theory. ' + (p ? `The operator Raft lists one as planned, ${p.t}. ` : w ? 'We found one only in the other direction. ' : 'We found none. ') + 'Real links need several milliseconds more, probably for coding and equipment.' };
}
function shockCard() {
  const T = R.T, last = R.hits[R.hits.length - 1], half = R.hits[Math.ceil(R.hits.length / 2) - 1]; $('card').innerHTML = `<div class="lead"><p class="big dup">${pre(last.r) ? `<i>${pre(last.r).trim()}</i> ` : ''}<b>${num(up(last.r))[0]}</b> ms</p><p class="dup">until news from ${esc(city[S.a].n)} reaches the last of ${R.hits.length} cities, ${esc(city[last.id].n)}. It reaches half of them ${half.r.lim ? 'in under' : rough(half.r) ? 'in about' : 'in'} ${num(up(half.r)).join(' ')}.</p><p>The white ring shows how far light has traveled. A city lights up when the news arrives: <b class="mw">by towers</b>, <b class="hf">by shortwave</b> or <b class="fib">by cable</b>.</p></div>
  ${ways(Object.keys(SCEN).map(k => `<label class="row"><input type="radio" name="sc" id="sc-${k}" value="${k}" ${k === S.sc ? 'checked' : ''}>${ico(ICO[k])}<span>${SHORT[k]}</span></label>`).join('')).replace('"scen"', '"scen mini"')}
  <div class="deep"><h3>Arrival times</h3><ol class="rank">${R.hits.map(h => `<li><button type="button" data-to="${h.id}"><span>${esc(city[h.id].n)}</span><b>${tm(h.r)}</b><em>${bar(h.r, T)}</em></button></li>`).join('')}</ol></div>${detBtn()}`;
}
function radioCard() {
  const G = [['mw', 'Microwave towers', 'tower'], ['hf', 'Shortwave radio', 'wave'], ['hy', 'Radio and cable', 'cable']], kind = r => r.legs[0].E.hy ? 'hy' : r.legs[0].m, ok = r => works(r.legs[0].E, SCEN[S.sc]), seen = {}, list = R.air.filter(r => { const E = r.legs[0].E, k = E.a + E.b + kind(r); return !seen[k] && (seen[k] = 1); }), up1 = list.filter(ok).length;
  $('card').innerHTML = `<div class="lead"><p class="big"><b>${up1}</b> radio links${up1 < list.length ? ' still work' : ''}</p><p>${up1 < list.length ? `${list.length - up1} of ${list.length} are blocked in this weather.` : `<span class="dup">Operators sell or announced these links.</span> <a href="#air">The list below</a> has ${airRows().filter(q => q.st === 'live' && q.k !== 'none').length}, including rival lines, short links and links without a published time. Private links are rarely announced.`}</p></div>
  <div class="seg" id="regs" role="group" aria-label="Part of the world">${Object.entries({ world: 'World', us: 'North America', eu: 'Europe', asia: 'Asia' }).map(([k, n]) => `<button type="button" data-g="${k}" aria-pressed="${k === S.region}">${n}</button>`).join('')}</div>
  <ul class="kinds">${G.map(([k, n, i]) => `<li>${ico(i, MED[k === 'hy' ? 'fib' : k].c)}<span>${n}<i style="background:${k === 'hy' ? HY : MED[k].c}"></i></span><b>${list.filter(r => kind(r) === k && ok(r)).length}</b></li>`).join('')}</ul>
  ${ways(Object.keys(SCEN).map(k => `<label class="row"><input type="radio" name="sc" id="sc-${k}" value="${k}" ${k === S.sc ? 'checked' : ''}>${ico(ICO[k])}<span>${SHORT[k]}</span></label>`).join('')).replace('"scen"', '"scen mini"')}
  <div class="deep">${G.map(([k, n]) => `<h3>${n}</h3><ol class="rank air">${list.filter(r => kind(r) === k).sort((p, q) => p.ms - q.ms).map(r => { const E = r.legs[0].E; return `<li><button type="button" data-p="${E.a}-${E.b}" ${ok(r) ? '' : 'class="off"'}><span>${esc(city[E.a].n)} to ${esc(city[E.b].n)}</span><b>${tm(E)}</b></button></li>`; }).join('')}</ol>`).join('')}<p class="note"><a href="#air">The full list</a> also has test stations, planned links and links that are gone.</p></div>${detBtn()}`;
}
// ---------- state changes
const wx = () => S.air ? S.sc : 'both'; // with the radio layer off, only cables are left, whatever the weather
function wish(a, b) { // the direct radio link that physics would allow where none is known, as a drawable route
  const d = ideal(a, b); if (!d) return null; const g = dense([at(a), at(b)]); return shape({ ms: d.ms, len: g.km, wish: true, legs: [{ from: a, to: b, m: d.k, ms: d.ms, len: g.km, rev: false, E: { a, b, m: d.k, pts: g.pts, cum: g.cum, geo: g.km } }] });
}
const wishDead = () => R.wish && !SCEN[S.sc][R.wish.legs[0].m];
function solve() {
  R = {}; S.arr = S.freeze = 0; const sc = wx(); if (S.mode === 'radio') { R.T = 60; R.air = EDGES.filter(E => E.m !== 'fib' || E.hy).map((E, i) => Object.assign(shape({ ms: E.ms, len: E.len, legs: [{ from: E.a, to: E.b, E, m: E.m, ms: E.ms, len: E.len, rev: false }] }), { o: i * 7.3 })); } else if (S.mode === 'trade') {
    R.light = straight(S.a, S.b); R.best = route(S.a, S.b, sc); R.clear = route(S.a, S.b, S.air ? 'clear' : 'both'); R.glass = route(S.a, S.b, 'both'); if (!R.best.air || Math.abs(R.best.ms - R.glass.ms) < 1e-9) R.best = R.glass; R.sat = S.sats ? satStats(S.a, S.b) : null; R.live = R.sat ? satPath(S.a, S.b) : null;
    R.wish = S.air ? wish(S.a, S.b) : null; const cut = S.air && R.clear.legs.some(l => !works(l.E, SCEN[sc])); if (cut) { R.dead = R.clear; R.why = SCEN[S.sc].n.toLowerCase(); }
    R.T = Math.max(R.glass.ms, R.sat ? R.sat.ms : 0, R.best.ms, R.wish ? R.wish.ms : 0);
  } else { R.hits = DATA.cities.filter(c => c.id !== S.a).map(c => { const r = route(S.a, c.id, sc), k = {}; r.legs.forEach(l => k[l.m] = (k[l.m] || 0) + l.ms); return { id: c.id, r, kind: Object.entries(k).sort((p, q) => q[1] - p[1])[0][0] }; }).sort((p, q) => p.r.ms - q.r.ms); R.T = R.hits[R.hits.length - 1].r.ms; }
}
function arrange() { // on narrow windows the map controls move into the race panel, and the rarely used ones into a drawer
  const n = !wide.matches; if (n) { $('jbar').append($('rad'), $('sats'), $('opt')); $('xtra').append($('view'), $('zoom'), $('pace'), $('more')); } else { $('tools').append($('rad'), $('sats'), $('view'), $('zoom')); $('jplay').append($('pace')); $('jbox').after($('more')); }
}
function status() { // one line under the weather buttons: what happens now, in words
  const w = $('why'); if (S.mode === 'radio') { w.textContent = S.sc === 'clear' ? 'Operators sell or announced every link shown here.' : { rain: 'Heavy rain blocks the towers. Shortwave and cable still work.', storm: 'A solar storm blocks shortwave. Towers and cable still work.', both: 'Rain blocks the towers and the storm blocks shortwave. Only cable still works.' }[S.sc]; return; }
  if (S.mode === 'shock') { const l = R.hits[R.hits.length - 1], h = R.hits[Math.ceil(R.hits.length / 2) - 1]; w.textContent = `Half of the ${R.hits.length} cities get the news in ${tm(h.r)}. The last is ${city[l.id].n}, after ${tm(l.r)}.`; return; }
  w.innerHTML = (why(true) || (R.best.air ? `${(t => t[0].toUpperCase() + t.slice(1))(path(R.best))}. ${(t => t[0].toUpperCase() + t.slice(1))(lead(R.best, R.glass, R.glass.ms - R.best.ms))} faster than the best cable.` : 'By cable all the way. We know of no working radio link with a published time on this route.')).replace(/(\d) (?=[mµn]s\b)/g, '$1&nbsp;');
}
function autoView() { // the view last chosen in this mode, except where the globe would hide half the story
  const far = S.mode === 'trade' && ang(at(S.a), at(S.b)) > 2.45, own = S.mode === 'shock' && calm ? 0 : 1; S.view = S.over ?? (far ? 0 : S.views[S.mode] ?? own); $('v-map').setAttribute('aria-pressed', !S.view); $('v-globe').setAttribute('aria-pressed', !!S.view); return far;
}
const setN = (k, id) => { $(k).querySelector('.n').textContent = city[id].n; $('ask').classList.toggle('long', $('from').textContent.length + $('to').textContent.length > 26); };
function update(move = true) {
  if (S.pick) { S.pick = false; hint(); } autoView(); solve(); hint(); setN('from', S.a); setN('to', S.b); document.body.dataset.mode = S.mode; $('m-trade').setAttribute('aria-pressed', S.mode === 'trade'); $('m-shock').setAttribute('aria-pressed', S.mode === 'shock'); $('m-radio').setAttribute('aria-pressed', S.mode === 'radio'); $('sats').setAttribute('aria-pressed', S.sats); $('rad').setAttribute('aria-pressed', S.air);
  const near1 = S.mode === 'trade' && !satStats(S.a, S.b); $('sats').classList.toggle('dim', near1); $('sats').title = near1 ? 'We compare satellites only on routes over 1,000 km' : 'Simulated, so they never count as the fastest route.';
  card(); status(); slowSay(); drawJourney(); measureUI(); if (move) { tip(null); $('card').scrollTop = 0; S.t = calm ? 1e9 : 0; hold = 0; S.own = S.far = false; frame(); } dirty = true; const h = S.mode === 'trade' ? `#${S.a}-${S.b}` : S.mode === 'radio' ? '#radio' : `#shock-${S.a}`; const user = booted && move; try { if (location.hash !== h && (user || !document.getElementById(location.hash.slice(1)))) history[user ? 'pushState' : 'replaceState'](null, '', h); } catch {} // an address that names a section stays until the reader picks other cities
  $('sum').textContent = S.mode === 'trade' ? `${city[S.a].n} to ${city[S.b].n}: light limit ${fmt(R.light.ms)}, fastest working route ${tm(R.best)}, best cable ${tm(R.glass)}, one way.` : S.mode === 'radio' ? 'Map of radio links between cities. The list below the map has all the links we found.' : `News from ${city[S.a].n} reaches ${city[R.hits[0].id].n} first, in ${tm(R.hits[0].r)}.`;
}
function setPair(a, b) { if (a === b) return; S.a = a; S.b = b; S.pick = false; S.over = null; S.mode = 'trade'; hint(); update(); }
function readHash() { const h = location.hash.slice(1), p = h.split('-'); if (h === 'radio') { S.mode = 'radio'; return true; } if (p[0] === 'shock' && city[p[1]]) { S.mode = 'shock'; S.a = p[1]; if (S.b === S.a) S.b = S.a === 'nyc' ? 'lon' : 'nyc'; return true; } if (city[p[0]] && city[p[1]] && p[0] !== p[1]) { S.a = p[0]; S.b = p[1]; S.mode = 'trade'; return true; } return false; }
function setView(m) { if (autoView()) S.over = m; else { S.views[S.mode] = m; S.over = null; keep('view-' + S.mode, m); } autoView(); frame(1700); }
function setMode(m) { if (m === S.mode) return; S.mode = m; S.region = 'world'; S.pick = false; S.over = null; hint(); update(); }

// ---------- light on the ground
function light(now, dt) { // sets LIT for this frame; true while the Earth has to be drawn again
  const L = LIT, was = [L.a, L.st, L.ti, L.rn].join(), air = S.mode === 'trade' && !S.pick; L.a = 0;
  if (!calm && S.mode === 'shock') { const w = S.t * C / RE; if (w > 0 && w < 3) Object.assign(L, { lon: city[S.a].lon, lat: city[S.a].lat, w, a: .8, g: 2 }); }
  if (!calm && air && S.arr) { const u = (now - S.arr) / 1400; if (u < 1) Object.assign(L, { lon: city[S.b].lon, lat: city[S.b].lat, w: .16 * (1 - (1 - u) ** 3), a: .7 * (1 - u), g: .8 }); }
  const step = (v, to) => calm ? to : v + Math.sign(to - v) * Math.min(Math.abs(to - v), dt / 600), age = (now - (S.wxT || -1e9)) / 4000; L.st = step(L.st, SCEN[S.sc].hf ? 0 : 1); if (L.st && !calm && age < 1) L.ti = 3 * (1 - (1 - age) ** 2);
  const wet = air && R.dead && !SCEN[S.sc].mw ? R.dead.legs.filter(l => l.m === 'mw' || l.E.hy).sort((p, q) => q.len - p.len)[0] : null; if (wet) { L.p = at(wet.from); L.q = at(wet.to); } L.rn = step(L.rn, wet ? 1 : 0); if (!L.p) L.rn = 0;
  return L.a > 0 || [L.a, L.st, L.ti, L.rn].join() !== was;
}
// ---------- loop
let last = 0, seen = true;
let slow = 16, frames = 0, maxRes = 2;
function pace(raw) { // lower the resolution when a device cannot keep up
  if (raw > 90) return; slow += (raw - slow) * .04; if (++frames > 90 && slow > 27 && maxRes > 1 && devicePixelRatio > 1) { maxRes -= .5; frames = 0; slow = 16; size(true); }
}
let said = '', between = false;
function later(h) { // words for the change of satellites between two messages
  const s = !h || S.pick ? '' : !h.done ? `The satellites keep moving: ${h.sec} s later` : h.old.ids.join() === R.live.ids.join() ? `${h.s} s later the path still uses the same satellites` : `${h.s} s later other satellites give a shorter path`; if (s === said) return; said = s; if (!wide.matches) { $('later').hidden = true; if (s) $('why').textContent = s; else status(); return; } $('later').textContent = s; $('later').hidden = !s;
}
function tick(now) {
  requestAnimationFrame(tick); const raw = now - last || 16, dt = Math.min(60, raw); last = now; if (!seen) return; pace(raw); if (fly) stepFly(dt);
  if (light(now, dt) || dirty) earth.draw(S.sun); if (dirty) { drawNet(); dirty = false; }
  if (S.play && !S.pick && !(fly && fly.t < .55 && S.t === 0)) { const D = (S.mode === 'trade' ? 6200 : 9500) / S.pace; if (S.t < R.T * 1.1) { let step = dt / D * R.T; if (S.mode === 'trade' && S.t < R.best.ms && S.t + step >= R.best.ms) { S.arr = now; if (R.best !== R.glass) S.freeze = 1500; } if (S.freeze > 0) { S.freeze -= dt; step *= .05; } S.t += step; } else if ((hold += dt) > (S.sats && R.live && !calm ? HAND : 700)) { S.t = 0; hold = S.arr = 0; R.hand = null; } sky(); }
  if (S.mode === 'shock' && S.view && !calm && !S.own) { const far = S.t > 33 && S.t < R.T * 1.1; if (far !== !!S.far) { S.far = far; go(far ? { ...home(), lon: wrap(city[S.a].lon + 165), lat: -city[S.a].lat * .2 } : target(), 2200); fly.dip = .06; } } // the globe turns once with the light, never against the hand of the reader
  if (S.play) S.rt = (S.rt || 0) + dt; drawFx(now); if (J) drawJfx(); const shown = Math.min(S.t, R.T), h = S.sats && S.mode === 'trade' && R.hand; later(h); if (!!h !== between) { between = !!h; slowSay(); } $('clock').textContent = h ? `+${h.sec} s` : (R.T < 1 ? Math.round(shown * 1000) + ' µs' : (shown + 1e-7).toFixed(R.T < 9.995 ? 2 : 1) + ' ms');
}
function size(force) {
  const b = $('stage').getBoundingClientRect(), same = b.width === cam.w && b.height === cam.h, q = Math.min(maxRes, devicePixelRatio || 1); if (same && q === dpr && !force) return; dpr = q; cam.w = b.width; cam.h = b.height; for (const c of [gcv, ncv, fcv]) { c.width = Math.round(b.width * dpr); c.height = Math.round(b.height * dpr); }
  if (R.T) { drawJourney(); measureUI(); if (!same) { const to = target(); if (fly) Object.assign(fly.b, to); else Object.assign(cam, { m: S.view, r: 0 }, to); } } dirty = true;
}

// ---------- input
const near = (x, y, d = 24) => { let b = null, m = d; for (const [id, px, py] of hits) { const q = Math.hypot(px - x, py - y); if (q < m) { m = q; b = id; } } const l = m > 9 && LAB.find(q => q.id && x > q.b[0] - 4 && x < q.b[0] + q.b[2] + 4 && y > q.b[1] - 6 && y < q.b[1] + q.b[3] + 6); return l ? l.id : b; };
function tip(id, x, y) { const t = $('tip'); if (!id) { t.hidden = true; return; } const c = city[id], k = clock(c), other = S.pick || (S.mode === 'shock' ? S.a : null), r = other && other !== id ? route(other, id, wx()) : null; t.innerHTML = `<b>${esc(c.n)}</b><span>${esc((c.dc?.[0] || [''])[0])}</span><span>${esc(k.now)}${c.open ? `. ${esc(c.mk)}: ${k.open ? 'open now' : 'closed now'}` : ''}</span>${r ? `<span class="v">${tm(r)} from ${esc(city[other].n)}</span>` : ''}${S.pick && id !== S.pick ? `<span>${TAP} to end the route here</span>` : !S.pick && id !== S.a ? `<span>${TAP} to ${S.mode === 'shock' ? 'send the news from' : 'start a route'} here</span>` : ''}`; t.hidden = false; const w = t.offsetWidth, h = t.offsetHeight, at = [[x + 16, y + 16], [x - w - 16, y + 16], [x + 16, y - h - 16], [x - w - 16, y - h - 16]].map(([p, q]) => [Math.max(8, Math.min(cam.w - w - 8, p)), Math.max(8, Math.min(cam.h - h - 8, q))]), [X, Y] = at.find(([p, q]) => !UI.some(u => hit([p, q, w, h], u))) || at[0]; t.style.left = X + 'px'; t.style.top = Y + 'px'; }
function toStage(far) { // up to the map; the link at the top then leads back to the same place in the lesson
  if (!far && wide.matches) return; const s = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('body>section'), k = $('howto'), f = document.activeElement;
  if (s) { const y = s.getBoundingClientRect().top; k.textContent = 'Back to where you were'; k.onclick = e => { e.preventDefault(); k.onclick = null; k.textContent = 'How it works'; scrollTo({ top: scrollY + s.getBoundingClientRect().top - y, behavior: calm ? 'auto' : 'smooth' }); if (s.contains(f)) f.focus({ preventScroll: true }); }; }
  $('hero').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); $('stage').focus({ preventScroll: true }); }
function inputs() {
  const st = $('stage'), P = new Map(); let moved = 0, pinch = 0, mid = null, from = null, held = false;
  const zoomAt = (f, x, y) => { // keeps the place under the pointer where it is; all the way out, the Earth moves back to the middle
    fly = null; S.own = true; const h = home(), k = cam.k * f, p = x == null ? null : unproject(x, y); if (f < 1 && k <= h.k * 1.05) { go(S.view ? { ...h, lon: cam.lon } : h, 600); return; }
    cam.k = Math.min(9000, k); if (p) for (let i = 0; i < 4; i++) { const q = unproject(x, y); if (!q) break; cam.lon = wrap(cam.lon + wrap(p[0] - q[0])); cam.lat = Math.max(-75, Math.min(80, cam.lat + p[1] - q[1])); } dirty = true; };
  const pan = (dx, dy) => { fly = null; S.own = true; const q = cam.r * cam.m, ex = dx * Math.cos(q) - dy * Math.sin(q), ey = dx * Math.sin(q) + dy * Math.cos(q); cam.lon = wrap(cam.lon - ex / cam.k / RAD / Math.max(.35, Math.cos(cam.lat * RAD))); cam.lat = Math.max(-75, Math.min(80, cam.lat + ey / cam.k / RAD)); dirty = true; };
  fcv.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); moved = pinch = 0; from = [e.clientX, e.clientY]; held = e.pointerType !== 'touch'; fcv.setPointerCapture(e.pointerId); });
  fcv.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  fcv.addEventListener('pointermove', e => {
    const b = st.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; S.ptr = [x, y];
    if (P.has(e.pointerId)) { const p = P.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [q, r] = [...P.values()], d = Math.hypot(q[0] - r[0], q[1] - r[1]), m = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; if (pinch) { pan(m[0] - mid[0], m[1] - mid[1]); zoomAt(d / pinch, m[0] - b.left, m[1] - b.top); } pinch = d; mid = m; moved = 99; return; }
      moved += Math.abs(dx) + Math.abs(dy); if (!held) { const X = Math.abs(e.clientX - from[0]), Y = Math.abs(e.clientY - from[1]); if (X < 8 || X < Y) return; held = true; } // one finger up or down scrolls the page, so only a sideways drag turns the Earth
      if (moved > 5) { pan(dx, dy); tip(null); } return; }
    const id = near(x, y); fcv.style.cursor = id ? 'pointer' : 'grab'; if (id !== S.hover) { S.hover = id; dirty = true; } tip(id, x, y);
  });
  const up = e => { const b = st.getBoundingClientRect(); if (P.delete(e.pointerId) && moved < 6 && e.type === 'pointerup') { const id = near(e.clientX - b.left, e.clientY - b.top, e.pointerType === 'touch' ? 34 : 24); if (id) pickCity(id); else unpick(); } if (P.size < 2) pinch = 0; };
  fcv.addEventListener('pointerup', up); fcv.addEventListener('pointercancel', up); fcv.addEventListener('pointerleave', () => { if (S.hover) { S.hover = null; dirty = true; } S.ptr = null; tip(null); });
  st.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const b = st.getBoundingClientRect(); zoomAt(Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * (e.ctrlKey ? .012 : .0055)), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
  st.addEventListener('keydown', e => { const d = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (d) { e.preventDefault(); pan(...d); } else if (e.key === '+' || e.key === '=') zoomAt(1.45); else if (e.key === '-') zoomAt(1 / 1.45); else if (e.key === '0') frame(900); });
  $('zin').onclick = () => zoomAt(1.45); $('zout').onclick = () => zoomAt(1 / 1.45); $('fit').onclick = () => frame(900);
  $('rad').onclick = () => { S.air = !S.air; keep('air', +S.air); const t = S.t; hold = 0; update(false); matrix(); S.t = Math.min(t, R.T); };
  $('opt').onclick = () => { const o = $('xtra').hidden; $('xtra').hidden = !o; $('opt').setAttribute('aria-expanded', o); $('hero').style.setProperty('--fh', $('foot').offsetHeight + 'px'); };
  $('sats').onclick = () => { S.sats = !S.sats; keep('sats', +S.sats); const t = S.t; hold = 0; update(false); S.t = Math.min(t, R.T); }; $('v-map').onclick = () => setView(0); $('v-globe').onclick = () => setView(1);
  for (const k of ['from', 'to', 'famous']) $(k).onclick = () => S.menu === k ? shut() : open(k); addEventListener('pointerdown', e => { if (S.menu && !e.target.closest('#picker,#from,#to,#famous')) shut(false); });
  $('swap').onclick = () => setPair(S.b, S.pick && S.pick !== S.b ? S.pick : S.a); $('m-trade').onclick = () => setMode('trade'); $('m-shock').onclick = () => setMode('shock'); $('m-radio').onclick = () => setMode('radio'); $('airmap').onclick = () => { setMode('radio'); toStage(true); };
  $('play').onclick = () => { S.play = !S.play; if (S.play && S.t >= R.T && !R.hand) S.t = 0; playBtn(); }; $('pace').onclick = () => { S.pace = { 1: 2, 2: .4, .4: 1 }[S.pace]; playBtn(); };
  const weather = k => { S.sc = k; S.wxT = performance.now(); update(false); S.t = calm ? 1e9 : 0; hold = 0; matrix(); };
  $('card').addEventListener('change', e => { if (e.target.name === 'sc') { const id = e.target.id; weather(e.target.value); $(id)?.focus({ preventScroll: true }); } });
  $('wxt').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) { weather(k); document.querySelector(`#wxt [data-k=${k}]`).focus({ preventScroll: true }); } };
  $('wx').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) { weather(k); document.querySelector(`#wx [data-k=${k}]`).focus({ preventScroll: true }); } };
  $('more').onclick = () => { S.deep = !S.deep; keep('deep', +S.deep); if (S.deep && S.det && wide.matches) { S.det = false; card(); } drawJourney(); measureUI(); if (wide.matches) frame(500); };
  $('card').addEventListener('click', e => { if (e.target.closest('#det')) { S.det = !S.det; if (S.det && S.deep && wide.matches) { S.deep = false; drawJourney(); } card(); const c = $('card'), h = S.det && c.querySelector('.deep h3'); if (h && wide.matches) { h.tabIndex = -1; c.scrollTop = h.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 14; h.focus({ preventScroll: true }); } else { c.scrollTop = 0; $('det').focus({ preventScroll: true }); } measureUI(); frame(500); } }); wide.addEventListener('change', () => { arrange(); card(); status(); drawJourney(); measureUI(); frame(1); }); matchMedia('(max-width:560px)').addEventListener('change', () => (metro(), tokyo()));
  $('card').addEventListener('click', e => { const b = e.target.closest('[data-to]'), q = e.target.closest('[data-p]'), g = e.target.closest('[data-g]'); if (g) { S.region = g.dataset.g; card(); frame(1100); document.querySelector(`#regs [data-g=${S.region}]`).focus({ preventScroll: true }); } if (b) setPair(S.a, b.dataset.to); if (q) setPair(...q.dataset.p.split('-')); if (b || q) { toStage(); if (wide.matches) $('det').focus({ preventScroll: true }); } });
  for (const g of ['grid', 'duel', 'airlist', 'ledger', 'story']) $(g).addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { setPair(...b.dataset.p.split('-')); toStage(true); } });
  addEventListener('hashchange', () => { const h = S.mode; if (readHash()) { shut(false); const g = S.mode; S.mode = h; g === h ? update() : setMode(g); } }); addEventListener('keydown', e => { if (e.key === 'Escape') S.menu ? shut() : unpick(); });
}
document.addEventListener('click', e => { const b = e.target.closest?.('.try'); if (!b) return; setPair(...b.dataset.pair.split('-')); S.sc = b.dataset.sc; S.wxT = performance.now() + 700; update(); matrix(); toStage(true); }); // a lesson shows its weather on the map
function scrub() { // drag along the race panel to move the clock by hand; point at a lane to see its line on the map
  const b = $('jbox'); let drag = false, from = null; b.tabIndex = 0; b.setAttribute('role', 'slider'); b.setAttribute('aria-label', 'Time since the message was sent'); b.setAttribute('aria-valuemin', 0); b.setAttribute('aria-valuemax', 100);
  const lane = e => { const y = e.clientY - b.getBoundingClientRect().top; return J.lanes.find(l => y < l.y + l.h) || J.lanes[J.lanes.length - 1]; }, look = k => { k = S.mode === 'trade' && !S.pick ? k : null; if (k !== S.look) { S.look = k; dirty = true; } };
  const say = () => { b.setAttribute('aria-valuenow', Math.round(Math.min(1, S.t / R.T) * 100)); b.setAttribute('aria-valuetext', fmt(Math.min(S.t, R.T))); }, set = t => { S.t = Math.max(0, Math.min(R.T, t)); S.freeze = hold = S.arr = 0; R.hand = null; if (S.play) { S.play = false; playBtn(); } say(); };
  const to = e => { const l = lane(e), f = Math.max(0, Math.min(1, (e.clientX - b.getBoundingClientRect().left - J.L) / (J.end - J.L))); look(l.k); set(f * (J.deep || !J.even || !l.r ? J.T : l.r.ms)); };
  b.addEventListener('pointerdown', e => { if (!J || S.pick || e.button) return; from = [e.clientX, e.clientY]; b.setPointerCapture(e.pointerId); if (e.pointerType !== 'touch') { drag = true; to(e); } });
  b.addEventListener('pointermove', e => { if (!J) return; if (from && !drag && Math.abs(e.clientX - from[0]) > 6) drag = true; if (drag) to(e); else if (e.pointerType === 'mouse') look(lane(e).k); });
  b.addEventListener('pointerup', e => { if (from && !drag) to(e); from = null; drag = false; if (e.pointerType === 'touch') look(null); }); b.addEventListener('pointercancel', () => { from = null; drag = false; look(null); }); b.addEventListener('pointerleave', () => { if (!drag) look(null); });
  b.addEventListener('focus', say); b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); set(Math.min(S.t, R.T) + d * R.T / 100); } });
}
function pickCity(id) { if (S.mode === 'shock') { S.a = id; if (S.b === id) S.b = id === 'nyc' ? 'lon' : 'nyc'; tip(null); update(); return; } if (!S.pick) { S.pick = id; tip(null); setN('from', id); $('to').querySelector('.n').textContent = 'pick a city'; hint(); dirty = true; } else if (id !== S.pick) { tip(null); setPair(S.pick, id); } else unpick(); }
function unpick() { if (!S.pick) return; S.pick = false; setN('from', S.a); setN('to', S.b); hint(); dirty = true; }
function hint() { $('hint').classList.toggle('on', !!S.pick); document.body.classList.toggle('picking', !!S.pick); $('hint').textContent = S.pick ? `From ${city[S.pick].n}. Now ${TAP.toLowerCase()} the other city.` : S.mode === 'shock' ? `${TAP} any city to send the news from there` : S.mode === 'radio' ? `${TAP} two cities to see the route` : `${TAP} two cities to see the route`; }
function playBtn() {
  $('play').innerHTML = ico(S.play ? 'pause' : 'play'); $('play').setAttribute('aria-label', S.play ? 'Pause' : 'Play'); $('pace').textContent = 'Speed: ' + { 1: 'normal', 2: 'fast', .4: 'slow' }[S.pace]; slowSay();
}
function slowSay() { if (!R.T || S.mode === 'radio') return; if (between && R.hand) { $('slow').textContent = 'between messages'; return; } const f = (S.mode === 'trade' ? 6200 : 9500) / S.pace / R.T, p = 10 ** Math.max(0, Math.floor(Math.log10(f)) - 1); $('slow').textContent = `${(Math.round(f / p) * p).toLocaleString('en-GB')} times slower than real time`; }
// ---------- choosing a city or a famous route
const FAME = { 'nyc-lon': 'Shortwave across the Atlantic', 'chi-nyc': 'Towers between futures and share markets', 'lax-nyc': 'Cable to Chicago, then towers', 'nyc-tyo': 'Towers to Chicago, then shortwave', 'lon-fra': 'Towers across the English Channel', 'chi-tyo': 'Shortwave for part of the day', 'lon-sin': 'Europe to Asia, probably part radio', 'ams-mil': 'Dutch shares are traded near Milan', 'syd-chi': 'Cable to Seattle, then towers', 'lon-jnb': 'Cable all the way', 'kyi-lon': 'Cable to Frankfurt, then towers' };
// words people may type instead of the name on the map
const AKA = { nyc: 'USA United States New Jersey Mahwah Carteret Secaucus NY NY4 NY5 HRT', chi: 'USA United States Aurora Illinois Globex', tor: 'Canada TSX', bos: 'USA United States', was: 'USA United States Ashburn Virginia DC', cmh: 'USA United States Ohio', mia: 'USA United States Florida', dal: 'USA United States Texas', lax: 'USA United States California LA', sfo: 'USA United States California', sea: 'USA United States Washington state', mex: 'Mexico', bog: 'Colombia nuam', sao: 'Brazil', scl: 'Chile', bue: 'Argentina', mtl: 'Canada', lim: 'Peru nuam',
  lon: 'LSE LSEG UK United Kingdom England Britain Slough Basildon LIFFE', dub: 'Ireland', ams: 'Netherlands Holland', par: 'France', fra: 'Germany', zrh: 'Switzerland', mil: 'Italy Milano Bergamo', mad: 'Spain MEFF', sto: 'Sweden', waw: 'Poland Warszawa GPW WSE', ist: 'Turkey Türkiye', osl: 'Norway', cph: 'Denmark', hel: 'Finland', vie: 'Austria Wien', lis: 'Portugal Lisboa', kyi: 'Ukraine Kiev Київ', cpt: 'South Africa', auh: 'UAE Emirates ADX', doh: 'Qatar', tlv: 'Israel TASE', dxb: 'UAE Emirates DFM', ruh: 'Saudi Arabia', cai: 'Egypt', jnb: 'South Africa Joburg JSE', los: 'Nigeria', nbo: 'Kenya',
  pus: 'South Korea Pusan', cgo: 'China CZCE', dlc: 'China DCE', can: 'China Canton', sgn: 'Vietnam Saigon HOSE', han: 'Vietnam', mnl: 'Philippines', akl: 'New Zealand', khi: 'Pakistan PSX', ala: 'Kazakhstan Almaata KASE', bom: 'India Bombay NSE', sin: 'Singapore', kul: 'Malaysia', jkt: 'Indonesia IDX', bkk: 'Thailand SET', hkg: 'Hongkong', szx: 'China SZSE', sha: 'China SSE SHFE', pek: 'China Peking', tpe: 'Taiwan TWSE', sel: 'South Korea KRX', tyo: 'Japan TSE JPX', osa: 'Japan JPX', syd: 'Australia' };
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const EAST = ['tyo', 'osa', 'sel', 'pus', 'pek', 'cgo', 'sha', 'can', 'szx', 'hkg', 'tpe', 'dlc'], USUAL = ['nyc', 'lon', 'chi', 'fra', 'tyo', 'sin', 'hkg', 'ams'];
const kindOf = r => { const k = {}; r.legs.forEach(l => k[l.m] = (k[l.m] || 0) + l.ms); return Object.entries(k).sort((p, q) => q[1] - p[1])[0][0]; };
function open(k) {
  shut(false); S.menu = k; tip(null); const el = $('picker'), one = S.mode === 'shock', other = k === 'from' ? S.b : S.pick || S.a, cur = k === 'from' ? S.a : S.b, val = r => `<i style="--c:${MED[kindOf(r)].c}">${{ about: '~', under: '<' }[pre(r).trim()] || ''}${num(up(r))[0]}${r.ms < .995 ? ' µs' : ''}</i>`; el.className = k === 'famous' ? 'routes' : ''; el.setAttribute('aria-label', k === 'famous' ? 'Routes to try' : 'Choose a city');
  if (k === 'famous') el.innerHTML = DATA.presets.map(p => { const [a, b] = p.split('-'); return `<button type="button" class="c" data-p="${p}"><span>${esc(city[a].n)} to ${esc(city[b].n)}<small>${wx() === 'clear' ? esc(FAME[p] || '') : path(route(a, b, wx())).replace(/^./, c => c.toUpperCase())}</small></span><i style="--c:${MED[kindOf(route(a, b, wx()))].c}">${tm(route(a, b, wx()))}</i></button>`; }).join('');
  else { const reg = { Americas: [], Europe: [], 'Middle East and Africa': [], 'East Asia': [], 'South Asia and Pacific': [] }; for (const c of DATA.cities) reg[c.r === 'Asia and Pacific' ? EAST.includes(c.id) ? 'East Asia' : 'South Asia and Pacific' : c.r].push(c);
    const row = c => `<button type="button" class="c" data-c="${c.id}" ${c.id === cur ? 'aria-current="true"' : ''} data-n="${esc(plain(c.n))}" data-s="${esc(plain([AKA[c.id] || '', c.site || '', ...(c.dc || []).flat(), ...(c.firms || [])].join(' ')))}"><span>${esc(c.n)}</span>${one || c.id === other ? '' : val(k === 'from' ? route(c.id, other, wx()) : route(other, c.id, wx()))}</button>`;
    el.innerHTML = `<input type="search" id="pq" placeholder="City, country, exchange or company" aria-label="Find a city, country, exchange or company" autocomplete="off" spellcheck="false">${one ? '' : `<p class="say">Fastest working route ${k === 'from' ? 'to' : 'from'} ${esc(city[other].n)}, one way in ms. “~” means about, “&lt;” means under.</p>`}<p class="usual">${one || innerWidth < 961 ? USUAL.filter(id => id !== other).map(id => `<button type="button" data-u="${id}">${esc(city[id].n)}</button>`).join('') : `<span>Fastest ${k === 'from' ? 'to' : 'from'} ${esc(city[other].n)}</span>` + DATA.cities.filter(c => c.id !== other).map(c => [c, k === 'from' ? route(c.id, other, wx()) : route(other, c.id, wx())]).sort((p, q) => p[1].ms - q[1].ms).slice(0, 5).map(([c, r]) => `<button type="button" data-u="${c.id}">${esc(c.n)} ${val(r)}</button>`).join('')}</p><div class="cols">${Object.entries(reg).map(([r, l]) => `<div class="r"><h2>${esc(r)}</h2>${l.slice().sort((p, q) => p.n.localeCompare(q.n)).map(row).join('')}</div>`).join('')}</div><p class="none" hidden>Nothing found. Try a country, such as Japan.</p>`; }
  el.hidden = false; el.style.top = $('head').offsetTop + (k === 'famous' ? $('mode') : $('ask')).offsetTop + (k === 'famous' ? $('mode') : $('ask')).offsetHeight + 8 + 'px'; $(k).setAttribute('aria-expanded', true); el.style.maxHeight = Math.max(180, innerHeight - el.getBoundingClientRect().top - 12) + 'px'; el.scrollTop = 0; if (k === 'famous') el.querySelector('.c').focus(); else if (matchMedia('(pointer:fine)').matches) $('pq').focus();
}
function shut(back = true) { const k = S.menu; if (!k) return; S.menu = null; $('picker').hidden = true; $(k).setAttribute('aria-expanded', false); if (back) $(k).focus({ preventScroll: true }); }
function choose(k, id) { shut(); if (S.mode === 'shock') return pickCity(id); if (k === 'from') return id === S.b ? setPair(id, S.a) : setPair(id, S.b); const a = S.pick || S.a; if (id !== a) setPair(a, id); else if (S.pick) unpick(); else setPair(S.b, id); }
function menu() {
  const el = $('picker'), vis = () => [...el.querySelectorAll('.c')].filter(b => b.offsetParent);
  el.addEventListener('click', e => { const u = e.target.closest('[data-u]'), b = e.target.closest('.c'); if (u) return choose(S.menu, u.dataset.u); if (!b) return; if (b.dataset.p) { shut(); setPair(...b.dataset.p.split('-')); } else choose(S.menu, b.dataset.c); });
  el.addEventListener('input', e => { // names that start with the text first, then other words that start with it
    const q = plain(e.target.value), rank = b => { const n = b.dataset.n; return !q ? 1 : n.startsWith(q) ? 1 : (' ' + n).includes(' ' + q) || (' ' + b.dataset.s + ' ').includes(' ' + q + ' ') ? 2 : (' ' + b.dataset.s).includes(' ' + q) ? 3 : 0; }; let k = 0; const l = [...el.querySelectorAll('[data-c]')];
    const named = q && l.some(b => b.dataset.n.startsWith(q)); for (const b of l) { let v = rank(b); if (named && !(' ' + b.dataset.n).includes(' ' + q)) v = 0; b.hidden = !v; b.style.order = v; k += !!v; b.classList.remove('top'); } el.querySelector('.cols').classList.toggle('flat', !!q); el.querySelector('.usual').hidden = !!q; el.querySelector('.none').hidden = k > 0; if (q && k) best().classList.add('top');
  });
  const best = () => vis().sort((p, q) => (p.style.order || 1) - (q.style.order || 1))[0];
  el.addEventListener('keydown', e => { const l = vis().sort((p, q) => (p.style.order || 1) - (q.style.order || 1)), f = document.activeElement, i = l.indexOf(f), d = { ArrowDown: 1, ArrowUp: -1 }[e.key], s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (e.key === 'Enter' && e.target.id === 'pq') { e.preventDefault(); if (e.target.value.trim()) best()?.click(); } else if (d) { e.preventDefault(); const j = i + d; j < 0 ? $('pq')?.focus() : l[Math.min(j, l.length - 1)]?.focus(); } else if (s && i >= 0) { const b = f.getBoundingClientRect(), z = l.map(q => [q, q.getBoundingClientRect()]).filter(([, r]) => (r.left - b.left) * s > 20).sort((p, q) => Math.abs(p[1].left - b.left) * 4 + Math.abs(p[1].top - b.top) - Math.abs(q[1].left - b.left) * 4 - Math.abs(q[1].top - b.top))[0]; if (z) { e.preventDefault(); z[0].focus(); } } });
  el.addEventListener('focusout', e => { if (S.menu && e.relatedTarget && !el.contains(e.relatedTarget) && e.relatedTarget.id !== S.menu) shut(false); });
}
function matrix() {
  $('grid').innerHTML = gridRows(wx()); $('wxt').innerHTML = Object.keys(SCEN).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === wx()}" ${S.air ? '' : 'disabled'}>${ico(ICO[k])}${{ clear: 'Clear', rain: 'Rain', storm: 'Solar storm', both: 'Both' }[k]}</button>`).join(''); const all = [...$('grid').querySelectorAll('td button')], cur = $('grid').querySelector(`[data-p="${S.a}-${S.b}"]`) || all[0]; for (const b of all) b.tabIndex = b === cur ? 0 : -1;
}
function gridKeys() { // one Tab stop for the whole table, arrow keys inside it; the headings of a cell light up and the corner says it in words
  const G = $('grid'), at = b => b.dataset.p.split('-').map(k => HUB.indexOf(k)), say = b => { for (const t of G.querySelectorAll('.on')) t.classList.remove('on'); const c = G.querySelector('thead .name'); if (!b) { c.innerHTML = 'From, down<br>To, across'; return; } const [i, j] = at(b), s = b.getAttribute('aria-label'), k = s.lastIndexOf(', '); G.tBodies[0].rows[i].cells[0].classList.add('on'); G.tHead.rows[0].cells[j + 1].classList.add('on'); c.innerHTML = `${s.slice(0, k)}<b>${s.slice(k + 2)}</b>`; };
  G.addEventListener('pointerover', e => say(e.target.closest('[data-p]'))); G.addEventListener('pointerleave', () => say(G.contains(document.activeElement) && document.activeElement.matches(':focus-visible') ? document.activeElement : null)); G.addEventListener('focusin', e => say(e.target.closest('[data-p]'))); G.addEventListener('focusout', () => say());
  G.addEventListener('keydown', e => { const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key], b = e.target.closest('[data-p]'); if (!d || !b) return; e.preventDefault(); let [i, j] = at(b); i += d[0]; j += d[1]; if (i === j) { i += d[0]; j += d[1]; } const n = G.querySelector(`[data-p="${HUB[i]}-${HUB[j]}"]`); if (n) { b.tabIndex = -1; n.tabIndex = 0; n.focus(); } });
}

// ---------- sections under the map
const KSPACE = ['lon-jnb', 'lon-sin', 'syd-chi', 'nyc-tyo', 'lon-tyo', 'nyc-sao', 'nyc-lon', 'chi-nyc'];
let ALLP = null, aim = 0; // 0: any satellite in sight, 1: a fixed grid
function space() { // how much added delay satellites can afford
  const x = +$('lag').value; ALLP ??= Object.entries(SATMS).map(([k, v]) => { const [a, b] = k.split('-'); return [v[0], route(a, b, 'clear').ms, v[3]]; }); const count = d => ALLP.filter(p => p[aim * 2] + d < p[1]).length, win = count(x), hard = count(7.5), tot = ALLP.length, rows = KSPACE.map(k => { const [a, b] = k.split('-'), q = satStats(a, b), r = route(a, b, 'clear'); return { k, a, b, s: aim ? q.grid : q.ms, r }; }), T = Math.max(...rows.map(q => Math.max(q.r.ms, q.s + 20, satStats(q.a, q.b).grid + 20)));
  $('lagv').textContent = x ? '+' + x + ' ms' : 'none'; $('lag').style.setProperty('--v', x * 5 + '%'); $('won').innerHTML = `<b>${win.toLocaleString('en-GB')}</b> <span>of ${tot.toLocaleString('en-GB')} city pairs more than 1,000 km apart would be faster by satellite in this simulation than on the best route we know.${x === 7.5 ? '' : ` With 7.5 ms of extra delay, as on a Starlink home link, it’s ${hard.toLocaleString('en-GB')}.`}</span>`;
  const via = r => 'by ' + [...new Set(r.legs.map(l => l.E.hy ? 'cable and radio' : { mw: 'tower', hf: 'shortwave', fib: 'cable' }[l.m]))].join(' and '), gain = q => { const d = q.r.ms - q.s - x; return `${q.r.lim ? d > 0 ? 'up to ' : 'at least ' : rough(q.r) ? 'about ' : ''}${fmt(Math.abs(d))} ${d > 0 ? 'faster' : 'slower'}`; };
  $('duel').innerHTML = rows.map(q => `<li class="${q.s + x < q.r.ms ? 'win' : ''}"><button type="button" data-p="${q.k}">${esc(city[q.a].n)} to ${esc(city[q.b].n)}</button><span class="ld">${gain(q)}</span><div><p>${q.r.legs.map(l => `<i style="--f:${l.ms / T};background:${l.E.hy ? 'repeating-linear-gradient(90deg,#0a5c93 0 9px,#c81e54 9px 14px)' : { mw: '#c81e54', hf: '#a8480a', fib: '#0a5c93' }[l.m]}"></i>`).join('')}<b>${tm(q.r)}</b> ${via(q.r)}</p><p class="s"><i style="--f:${q.s / T}"></i><i class="x" style="--f:${x / T}"></i>${q.r.ms > q.s + x ? `<i class="gap" style="--f:${(q.r.ms - q.s - x) / T}"></i>` : ''}<b>${fmt(q.s + x)}</b> by satellite, simulated</p></div></li>`).join('');
}
const METRO = { // one-way microseconds: radio, then fibre
  nj: { n: 'New Jersey', p: { m: [41.0803, -74.1547, 'Mahwah', 'NYSE', 'r'], s: [40.7776, -74.0709, 'Secaucus', 'Cboe and others', 'r'], c: [40.584, -74.242, 'Carteret', 'Nasdaq', 'l'] }, l: [['m', 's', 117, 187, 1], ['s', 'c', 87, 149.5, 1], ['m', 'c', 192, 320, -1, '187 to 192']] },
  ldn: { n: 'London', p: { s: [51.5232, -.6292, 'Slough', 'Cboe Europe', 'l'], l: [51.5116, -.0021, 'Docklands', 'London Stock Exchange', 'b'], b: [51.576, .4886, 'Basildon', 'ICE Futures', 'r'] }, l: [['s', 'l', 163, 251, -1], ['s', 'b', 271, 0, 1], ['l', 'b', 0, 253, -1]] }
};
const ruler10 = (sc, H) => `<path d="M22 ${H - 26}v7h${(10 * sc / 111.2).toFixed(1)}v-7" fill="none" stroke="#fff" stroke-width="1.5"/><text x="${(32 + 10 * sc / 111.2).toFixed(1)}" y="${H - 18}" class="ts">10 km, light needs 33 µs</text>`; // distance and time on one bar
function metro() { // small maps with dots that run at true relative speed: 1 microsecond is shown as 16 milliseconds
  const phone = innerWidth <= 560; for (const k in METRO) { const W = phone ? 380 : 620, H = phone ? (k === 'ldn' ? 300 : 440) : k === 'ldn' && innerWidth <= 960 ? 340 : 470, Q = METRO[k], ids = Object.keys(Q.p), xy = {}, ldn = k === 'ldn', la0 = ids.reduce((t, i) => t + Q.p[i][0], 0) / ids.length, f = Math.cos(la0 * RAD), lons = ids.map(i => Q.p[i][1] * f), lats = ids.map(i => Q.p[i][0]), sc = ldn ? (W - 130) / (Math.max(...lons) - Math.min(...lons)) : (H - 130) / (Math.max(...lats) - Math.min(...lats)), mx0 = (Math.max(...lons) + Math.min(...lons)) / 2, my0 = (Math.max(...lats) + Math.min(...lats)) / 2, X = (lo, la) => [W / 2 + (lo * f - mx0) * sc, H / 2 - (la - my0) * sc - (ldn ? phone ? 26 : 50 : 0)]; ids.forEach(id => xy[id] = X(Q.p[id][1], Q.p[id][0]));
    let o = ''; if (typeof GEO !== 'undefined') { const path = (a, z) => { let x = 0, y = 0, d = ''; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; d += (i ? 'L' : 'M') + X(x / 1000, y / 1000).map(v => v.toFixed(1)).join(' '); } return d + z; }; o += `<path class="land" d="${GEO.m[k].l.map(a => path(a, 'Z')).join('')}"/><path class="riv" d="${GEO.m[k].r.map(a => path(a, '')).join('')}"/>`; }
    for (const [a, b, mw, fb, side, say] of Q.l) { const [p, q] = [xy[a], xy[b]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / L * side, ny = -(q[0] - p[0]) / L * side, bow = fb ? Math.min(46, 16 + L * .16) : 0, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, F = `M${p} Q${mx + nx * bow * 2} ${my + ny * bow * 2} ${q}`, D = `M${p} L${q}`, dot = (path, us, col) => calm ? '' : `<circle r="5.500" fill="#fff" stroke="${col}" stroke-width="2.500"><animateMotion dur="${us * 16}ms" repeatCount="indefinite" path="${path}"/></circle>`;
      if (fb) o += `<path d="${F}" class="f"/>${dot(F, fb, '#8fd3ff')}`; if (mw) o += `<path d="${D}" class="m"/>${dot(D, mw, '#ff5c8a')}`; const lx = mx + nx * (bow + 9), ly = my + ny * (bow + 9), an = Math.abs(nx) < .5 ? 'middle' : nx > 0 ? 'start' : 'end'; if (L > 60) o += `<text x="${lx}" y="${ly + (ny < -.5 ? (mw && fb ? -20 : 0) : ny > .5 ? (phone && ldn ? 45 : 14) : -4)}" text-anchor="${an}">${fb ? `<tspan class="tf">${fb} µs</tspan>` : ''}${mw ? `<tspan x="${lx}" dy="${fb ? 20 : 0}" class="tm">${say || mw} µs</tspan>` : ''}</text>`; }
    for (const id of ids) { const [, , t, d, side] = Q.p[id], [x, y] = xy[id], [dx, dy, an] = { r: [17, 0, 'start'], l: [-17, 0, 'end'], t: [0, phone ? -106 : -58, 'middle'], b: [0, 34, 'middle'] }[ldn && 'lr'.includes(side) ? 'b' : side]; if (side === 't') o += `<path d="M${x} ${y - 12}V${y - (phone ? 82 : 34)}" stroke="#fff"/>`; o += `<rect x="${x - 8}" y="${y - 10}" width="16" height="20" rx="3" class="r"/><path d="M${x - 4} ${y - 4}h5M${x - 4} ${y}h5M${x - 4} ${y + 4}h5" class="r2"/><text x="${x + dx}" y="${y + dy}" text-anchor="${an}"><tspan class="tb">${t}</tspan><tspan x="${x + dx}" dy="17" class="ts">${d}</tspan></text>`; }
    o += ruler10(sc, H); $('metro-' + k).innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${Q.n}: ${Q.l.map(l => `${Q.p[l[0]][2]} to ${Q.p[l[1]][2]}, ${[l[2] && (l[5] || l[2]) + ' microseconds by radio', l[3] && l[3] + ' microseconds by fiber'].filter(Boolean).join(', ')}`).join('. ')}">${o}</svg><ul class="key"><li><i style="background:#ff5c8a"></i>${ldn ? 'Radio' : 'Radio or laser'}</li><li><i style="background:#8fd3ff"></i>Fiber</li></ul>`; }
}
const BAY = { // towers around Tokyo Bay: places, lines and shortwave stations
  p: { land: [139.9754, 35.0058, 'Cable landing', 'Minamiboso', 'r'], toy: [139.7928, 35.6485, 'Toyosu', 'exchange data center', 'l'], inz: [140.1209, 35.791, 'Inzai', 'data centers', 'r'], cos: [139.952, 35.1108], kan: [139.9636, 35.2531], mot: [139.936, 35.247], ari: [139.7996, 35.638], got: [139.9448, 35.082] },
  l: [['McKay Brothers', '#ff5c8a', ['land', 'cos', 'kan', 'ari', 'toy']], ['GT Technologies', '#ff5c8a', ['land', 'cos', 'mot', 'ari', 'toy']], ['High Bar (Jump and Virtu)', '#ff5c8a', ['land', 'got', 'mot', 'toy']], ['NuVo (DRW)', '#ff5c8a', ['cos', 'mot', 'toy']], ['', '#ff5c8a', ['kan', 'inz']]],
  h: [[140.0196, 35.4464, 'IMC', 'Chicago, the Philippines and Johor, next to Singapore'], [140.0373, 35.4235, 'Ermis', 'New York and Johor'], [139.9636, 35.2531, 'McKay Brothers', 'Hong Kong and Singapore'], [139.8652, 35.2633, 'Tower Research', 'Seattle, Hong Kong and Singapore'], [139.9556, 35.1147, 'Raft', 'Chicago, London and Singapore'], [139.9485, 35.1103, 'GT Technologies', 'Johor, London and Indiana, next to Chicago'], [139.9369, 34.9631, 'High Bar (Jump and Virtu)', 'Chicago, London and Johor']]
};
function tokyo() {
  const phone = innerWidth <= 560, W = 620, H = 700, f = Math.cos(35.38 * RAD), sc = 730, X = (lo, la) => [W / 2 + (lo - 139.93) * f * sc, H / 2 - (la - 35.375) * sc]; let o = '';
  if (typeof GEO !== 'undefined') { const path = (a, z) => { let x = 0, y = 0, d = ''; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; d += (i ? 'L' : 'M') + X(x / 1000, y / 1000).map(v => v.toFixed(1)).join(' '); } return d + z; }; o += `<path class="land" d="${GEO.m.tky.l.map(a => path(a, 'Z')).join('')}"/>`; }
  o += `<text x="${X(139.76, 35.415)[0]}" y="${X(139.76, 35.415)[1]}" class="sea" text-anchor="middle">Tokyo Bay</text><text x="${X(140.30, 34.925)[0]}" y="${X(140.30, 34.925)[1]}" class="sea" text-anchor="middle">Pacific Ocean</text>`;
  BAY.l.forEach(([n, col, ids], k) => { const off = (k - 1.5) * 3.2, q = ids.map(i => { const [x, y] = X(...BAY.p[i]); return [(x + (k < 4 ? off : 0)).toFixed(1), y.toFixed(1)]; }), d = 'M' + q.map(v => v.join(' ')).join('L'); let us = 0; for (let i = 1; i < ids.length; i++) us += km(BAY.p[ids[i - 1]], BAY.p[ids[i]]) / AIR * 1000; o += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${n ? 2.4 : 1.6}"/>${calm ? '' : `<circle r="4.500" fill="#fff" stroke="${col}" stroke-width="2.500"><animateMotion dur="${Math.round(us * 16)}ms" repeatCount="indefinite" path="${d}"/></circle>`}`; q.slice(1, -1).forEach(([x, y]) => o += `<circle cx="${x}" cy="${y}" r="3.600" fill="#0a1f36" stroke="${col}" stroke-width="2"/>`); });
  const spot = {}; BAY.h.forEach(([lo, la], i) => { let [x, y] = X(lo, la); const dx = [34, 34, 34, -40, 36, -34, -34][i], dy = [-10, 12, -4, 0, -8, 14, 0][i]; o += `<path d="M${x} ${y}l${dx * .7} ${dy * .7}" stroke="#ffb877" stroke-width="1.500"/><circle cx="${x}" cy="${y}" r="3" fill="#ffb877"/><circle cx="${x + dx}" cy="${y + dy}" r="${phone ? 16 : 11}" fill="#ffb877"/><text x="${x + dx}" y="${y + dy + (phone ? 7 : 5)}" text-anchor="middle" class="no">${i + 1}</text>`; });
  for (const i of ['land', 'toy', 'inz']) { const [lo, la, t, d, side] = BAY.p[i], [x, y] = X(lo, la), dx = side === 'r' ? 17 : -17, an = side === 'r' ? 'start' : 'end'; o += `<rect x="${x - 8}" y="${y - 10}" width="16" height="20" rx="3" class="r"/><path d="M${x - 4} ${y - 4}h5M${x - 4} ${y}h5M${x - 4} ${y + 4}h5" class="r2"/><text x="${x + dx}" y="${y}" text-anchor="${an}"><tspan class="tb">${t}</tspan><tspan x="${x + dx}" dy="${phone ? 24 : 17}" class="ts">${d}</tspan></text>`; }
  o += ruler10(sc, H); $('tky').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of Tokyo Bay with four tower lines from the Boso coast toward the exchange data center in Toyosu, and seven shortwave test stations">${o}</svg><ul class="key"><li><i style="background:#ff5c8a"></i>Tower lines: ${BAY.l.filter(l => l[0]).map(l => l[0]).join(', ')}</li><li><i class="n"></i>Shortwave test station</li></ul>`;
  $('bayus').textContent = Math.round(km(BAY.p.land, BAY.p.toy) / C * 1000); $('hfst').innerHTML = BAY.h.map(([, , n, t]) => `<li><b>${n}</b> aims at ${t}</li>`).join('');
}
function race() { // the length of a bar is its travel time. The race runs once, when the reader gets here: 200 milliseconds on screen for each real one
  const B = [...document.querySelectorAll('.trk')]; for (const t of B) t.closest('article').style.setProperty('--w', t.dataset.ms / 27.18); if (calm) return;
  new IntersectionObserver((e, o) => { if (!e[0].isIntersecting) return; o.disconnect(); for (const t of B) t.firstElementChild.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: t.dataset.ms * 200, fill: 'backwards' }); }, { threshold: .25 }).observe($('tracks'));
}
function scale() { // from a chip to a blink, each step ten times longer
  const L = ns => (Math.log10(ns) - 1) / 8 * 100, it = [[13.9, '13.9 ns', 'a special chip reacts to a new price', 60], [3336, '3.3 µs', 'light covers one kilometer', 240], [7100, '5 to 10 µs', 'most common lead in a race for London shares', 195], [46000, '46 µs', 'half of London races won by less', 150], [87000, '87 µs', 'nearby exchanges, by radio', 105, 'mw'], [350000, '350 µs', 'a speed bump', 60], [2286000, '2.29 ms', 'London to Frankfurt by tower', 240, 'mw'], [4e6, 'under 4 ms', 'Chicago to New York by tower', 195, 'mw'], [25e6, 'under 25 ms', 'New York to London by shortwave', 150, 'hf'], [31.6e6, '20 to 50 ms', 'a small US order is carried out', 105], [1e8, '100 to 400 ms', 'an eye blink', 60]];
  $('scale').innerHTML = '<div class="ax"></div>' + ['10 ns', '100 ns', '1 µs', '10 µs', '100 µs', '1 ms', '10 ms', '100 ms', '1 s'].map((t, i) => `<span class="tk" style="left:${i / 8 * 100}%${i === 0 ? ';transform:none' : i === 8 ? ';transform:translateX(-100%)' : ''}">${t}</span>`).join('') + [[5e3, 1e4], [2e7, 5e7], [1e8, 4e8]].map(([a, b]) => `<span class="sp" style="left:${L(a)}%;width:${L(b) - L(a)}%"></span>`).join('') + it.map(([u, b, t, h, k]) => `<p class="it${k ? ' ' + k : ''}" style="left:${L(u)}%;--h:${h}px"><b><span>${b}</span></b><span>${t}</span></p>`).join('') + tall(it);
}
function tall(it) { // the same ruler upright, for windows up to 1,180 px
  const small = innerWidth < 350, P = small ? 94 : 84, y = ns => (Math.log10(ns) - 1) * P + 10, H = 8 * P + 20, Y = it.map(q => y(q[0])); for (let k = 0; k < 400; k++) for (let i = 1; i < Y.length; i++) { const d = (small ? 65 : innerWidth < 480 ? 56 : 44) - (Y[i] - Y[i - 1]); if (d > 0) { Y[i - 1] -= d / 2; Y[i] += d / 2; } }
  return `<div class="tall" style="height:${H}px"><svg width="110" height="${H}"><path d="M62 10V${H - 10}" stroke="currentColor" stroke-width="2"/>${['10 ns', '100 ns', '1 µs', '10 µs', '100 µs', '1 ms', '10 ms', '100 ms', '1 s'].map((t, i) => `<path d="M56 ${10 + i * P}h12" stroke="currentColor" stroke-width="2"/><text x="50" y="${14.5 + i * P}" text-anchor="end">${t}</text>`).join('')}${[[5e3, 1e4], [2e7, 5e7], [1e8, 4e8]].map(([a, b]) => `<path d="M62 ${y(a)}V${y(b)}" stroke="currentColor" stroke-width="9"/>`).join('')}${it.map((q, i) => `<path d="M62 ${y(q[0])}h12L92 ${Y[i]}h13" fill="none" stroke="currentColor" stroke-width="1.5"/>`).join('')}</svg>${it.map((q, i) => `<p style="top:${Y[i]}px"><b>${q[1]}</b>${q[2]}</p>`).join('')}</div>`;
}
function orb() { // satellites over a small globe, drawn only while it is on screen
  const cv = $('orb'), c = cv.getContext('2d'), X = new Float32Array(SAT.n * 3), sea = route('lon', 'jnb', 'both'), q = satStats('lon', 'jnb'); let on = false, t0 = 0, st = 1200, path = null, w = 0;
  const P = (lo, la, h, o) => { const dl = (lo - 17) * RAD, a = la * RAD, l0 = 13 * RAD, r = (1 + h) * w * .43, z = Math.sin(l0) * Math.sin(a) + Math.cos(l0) * Math.cos(a) * Math.cos(dl); o.x = w / 2 + r * Math.cos(a) * Math.sin(dl); o.y = w / 2 - r * (Math.cos(l0) * Math.sin(a) - Math.sin(l0) * Math.cos(a) * Math.cos(dl)); o.z = z; return o; }, o = {};
  const run = (pts, col, lw, dash) => { let pen = 0; c.beginPath(); for (const p of pts) { P(p.lon ?? p[0], p.lat ?? p[1], p.alt || 0, o); if (o.z < 0) { pen = 0; continue; } pen++ ? c.lineTo(o.x, o.y) : c.moveTo(o.x, o.y); } c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); };
  const dot = (r, t, col) => { if (t < 0 || t > r.ms) t = Math.max(0, Math.min(r.ms, t)); const p = where(r, t); P(p.lon, p.lat, p.alt, o); c.fillStyle = col; c.beginPath(); c.arc(o.x, o.y, 8, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, o.y, 4, 0, 7); c.fill(); };
  let ct = 0, hd = null, was = aim; const FLY = 5200, MOVE = 2600; // the sky stands still during a flight, then runs ahead to the next chain
  const draw = now => { if (!on) return; requestAnimationFrame(draw); if (now - t0 < 30) return; const dt = Math.min(80, now - t0); t0 = now; const d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth; if (W !== w || cv.width !== Math.round(W * d)) { w = W; cv.width = cv.height = Math.round(W * d); } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, w);
    if (!path) { moveSats(st, X); path = satPath('lon', 'jnb', X, null, aim); } if (aim !== was) { was = aim; path = satPath('lon', 'jnb', X, null, aim); hd = null; ct = 0; } if (!calm) ct += dt; if (ct > FLY) { hd ??= { t0: st, ids: path.ids, s: nextChain('lon', 'jnb', st, path.ids, aim) }; const u = Math.min(1, (ct - FLY) / MOVE / .7), e = u * u * (3 - 2 * u); moveSats(st = hd.t0 + hd.s * e, X); if (u < 1) path = satPath('lon', 'jnb', X, hd.ids); else if (!hd.done) { hd.done = 1; path = satPath('lon', 'jnb', X, null, aim); } if (ct > FLY + MOVE) { ct = 0; hd = null; } }
    const sats = back => { c.fillStyle = back ? 'rgba(75,43,184,.28)' : '#4b2bb8'; for (let i = 0; i < SAT.n; i++) { P(Math.atan2(X[i * 3 + 1], X[i * 3]) / RAD, Math.asin(X[i * 3 + 2] / SAT.r) / RAD, SAT.up, o); if (o.z < 0 === back) c.fillRect(o.x - 1.2, o.y - 1.2, 2.4, 2.4); } };
    sats(true); c.fillStyle = '#b5a3f5'; c.beginPath(); c.arc(w / 2, w / 2, w * .43, 0, 7); c.fill(); if (VEC) for (const l of VEC.c) run(l.p, 'rgba(29,17,69,.62)', 1); sats(false); run(sea.P, '#0a5c93', 3); if (path) { run(path.P, '#fff', 5); run(path.P, '#4b2bb8', 2.5); }
    const T = Math.max(sea.ms, q.grid + 20) * 1.12, t = calm ? T : Math.min(1, ct / FLY) * T; dot(sea, t, '#0a5c93'); if (path) dot(path, (t - +$('lag').value) * path.ms / (aim ? q.grid : q.ms), '#4b2bb8'); };
  new IntersectionObserver(e => { const v = e[e.length - 1].isIntersecting; if (v && !on) { on = true; requestAnimationFrame(draw); } on = v; }).observe(cv);
}
// Every radio link: those in the routing, plus DATA.air for the ones without a place on the map (short hops, planned, retired, evidence only).
let AIR_ALL = null, airTab = 'mw';
function airList() {
  AIR_ALL ??= airRows(); const T = AIR_TABS, of = airKind, n = {}; for (const q of AIR_ALL) n[of(q)] = (n[of(q)] || 0) + 1;
  $('airtabs').innerHTML = Object.keys(T).filter(k => n[k]).map(k => `<button type="button" data-k="${k}" aria-pressed="${k === airTab}">${T[k]} ${n[k]}</button>`).join('');
  const rows = airOrder(AIR_ALL.filter(q => of(q) === airTab));
  $('airnote').textContent = { metro: 'One-way times between nearby data centers. Some are old, so we give the year.', seen: 'None of these is a confirmed radio service. The Japanese stations come from public records of licenses and companies, many of them collected by the radio amateur JJ1WTL. The firms haven’t confirmed them. US test licenses don’t allow a commercial service.', off: 'Some of these links were announced, but we couldn’t find them in service. Others are no longer listed by any operator, though some of those may still run.', none: 'We searched public sources in December 2026. A private link may still exist.' }[airTab] || '';
  $('airlist').innerHTML = rows.map(airRow).join('');
  $('airlist').classList.remove('all'); $('airall').textContent = `Show all ${rows.length}`; $('airall').hidden = rows.length <= (innerWidth <= 560 ? 6 : 8);
  const cnt = s => AIR_ALL.filter(q => q.st === s && q.k !== 'none').length; $('airsay').innerHTML = `This list holds the tower, shortwave and laser links that public sources mention. In December 2026 we found ${cnt('live')} of them in service or announced, and ${cnt('old')} more with only an old figure.`; mark($('airsay'));
}
// Every link with its evidence, one row each. The details of a row are written when it is opened.
const LED = { m: 'all', q: '', by: 'top', all: false };
// ---------- numbered notes: the number after a statement opens the sources behind it, and how it was worked out
const NOTES = new Map(), noteList = sec => NOTES.get(sec) || NOTES.set(sec, sec.id === 'story' ? [...[...sec.querySelectorAll('.lede sup[data-f]')].map(m => m.dataset.f), ...STEPS.flatMap(s => [...s.p.matchAll(/data-f="([^"]+)"/g)].map(m => m[1]))].filter((k, i, l) => l.indexOf(k) === i) : []).get(sec);
const behind = f => { const say = [], src = []; for (const k of f.split(' ')) if (k.startsWith('link:')) { const l = FACTS.links[k.slice(5)]; if (l) src.push(...(l.t?.s || []), ...l.s); } else if (FACTS.fact[k]) { if (FACTS.fact[k][0]) say.push(FACTS.fact[k][0]); src.push(...FACTS.fact[k][1]); } return { say, src: [...new Set(src)].map(i => FACTS.src[i]) }; };
const srcLinks = l => l.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`);
function mark(root) { if (!window.FACTS?.fact) return; for (const m of root.querySelectorAll('sup[data-f]')) { const L = noteList(m.closest('section')), k = m.dataset.f, b = behind(k); if (!b.src.length && !b.say.length) { m.textContent = ''; continue; } if (!L.includes(k)) L.push(k); const n = L.indexOf(k) + 1, t = m.previousSibling, w = t?.nodeType === 3 && !m.closest('.nb') && /\S+$/.exec(t.data); if (w) { const s = document.createElement('span'); s.className = 'nb'; const term = !w.index && !/[\p{L}\p{N}]/u.test(w[0]) && t.previousSibling?.nodeType === 1 ? t.previousSibling : ''; t.data = t.data.slice(0, w.index); m.before(s); s.append(term, w[0], m); } m.innerHTML = `<button type="button" aria-label="Note ${n}: sources" aria-haspopup="dialog">${n}</button>`; } }
function notes() {
  if (!window.FACTS?.fact) return; mark(document.body);
  for (const box of document.querySelectorAll('details.cites')) { const L = noteList(box.closest('section')); for (const k of (box.dataset.f || '').split(' ')) if (k && !L.includes(k)) L.push(k); const more = (box.dataset.f || '').split(' '), half = box.closest('.rainy,.sunny'), own = half && new Set([...[...half.querySelectorAll('sup[data-f]')].map(m => m.dataset.f), ...more]), seen = new Map();
    const li = L.map((k, i) => { if (own && !own.has(k)) return ''; const b = behind(k); return `<li value="${i + 1}">${b.src.map(([t, u]) => { const at = seen.get(u); if (!at) seen.set(u, i + 1); return `<a href="${esc(u)}" title="${esc(t)}" target="_blank" rel="noopener">${at ? 'as in note ' + at : esc(t)}</a>`; }).join('; ') || esc(b.say[0])}</li>`; }).join(''); box.innerHTML = `<summary>Sources for this part: ${seen.size}</summary><ol>${li}</ol>`; }
  $('srcs').previousElementSibling.textContent = `All sources, A to Z: ${allSrc().size.toLocaleString('en-GB')}`;
}
function pop(btn, name, html) { // the small dark box under a note number or a word
  const p = $('fn'), r = btn.getBoundingClientRect(); p.setAttribute('aria-label', name); p.innerHTML = html; p.showPopover(); const w = p.offsetWidth, h = p.offsetHeight, below = r.bottom + 8 + h < innerHeight || r.top < h + 12; p.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left - 24)) + 'px'; p.style.top = Math.max(10, below ? r.bottom + 8 : r.top - h - 8) + 'px';
}
function openNote(btn) {
  const k = btn.parentNode.dataset.f, b = behind(k); pop(btn, 'Sources of this statement', `<b>Note ${btn.textContent}</b>${b.say.map(t => `<p>${esc(t)}</p>`).join('')}<ul>${srcLinks(b.src).map(t => `<li>${t}</li>`).join('')}</ul>`);
}
// The first use of a trading word in each lesson becomes a button that opens its meaning, taken from Words to know.
const TERM = ['price-time priority', 'latency arbitrage', 'adverse selection', 'matching engine', 'market maker', 'stale quote', 'order book', 'price impact', 'speed bump', 'bid', 'ask', 'spread', 'tick', 'ionosphere', 'basis point', 'dB', 'hop', 'frequency'], TERMS = new RegExp(`\\b(${TERM.join('|')})s?\\b`, 'i'), told = new WeakMap();
function gloss(root) {
  const sec = root.closest('section'), seen = root.id === 'st-p' ? new Set() : told.get(sec) || told.set(sec, new Set()).get(sec), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('button,a,sup')) L.push(w.currentNode);
  for (let n of L) for (let m; n && (m = TERMS.exec(n.data));) { const k = m[1].toLowerCase(), r = n.splitText(m.index); n = r.splitText(m[0].length); if (seen.has(k)) continue; seen.add(k); const b = document.createElement('button'); b.type = 'button'; b.className = 'w'; b.dataset.w = k; b.setAttribute('aria-haspopup', 'dialog'); b.textContent = m[0]; r.replaceWith(b); }
}
function openWord(btn) { const t = [...document.querySelectorAll('#words dt')].find(t => t.textContent.split(',')[0].toLowerCase() === btn.dataset.w || t.textContent.toLowerCase().includes(`(${btn.dataset.w})`)), d = t.nextElementSibling.cloneNode(true); d.querySelectorAll('sup').forEach(s => s.remove()); pop(btn, 'Meaning of this word', `<b>${t.textContent}</b><p>${d.innerHTML}</p><p><a href="#words">Glossary</a></p>`); }
let noteBtn; document.addEventListener('click', e => { const b = e.target.closest?.('sup[data-f] button,button.w'); if (!b) return; noteBtn = b; (b.classList.contains('w') ? openWord : openNote)(b); if (!e.detail) ($('fn').querySelector('a') || $('fn')).focus({ preventScroll: true }); }); // opened by keyboard: go to the first source, and back to the number when the note closes
$('fn').addEventListener('beforetoggle', e => { if (e.newState === 'closed' && $('fn').contains(document.activeElement)) noteBtn?.focus({ preventScroll: true }); });
function ledger() {
  const words = E => plain([cityName(E.a), cityName(E.b), AKA[E.a] || '', AKA[E.b] || '', E.op || '', FX(E)?.n || '', FX(E)?.r || ''].join(' ')), q = plain(LED.q), n = { all: LIVE.length }; for (const E of LIVE) n[KIND(E)] = (n[KIND(E)] || 0) + 1;
  $('ledkind').innerHTML = Object.entries({ all: 'All', mw: 'Microwave', hf: 'Shortwave', hy: 'Radio and cable', fib: 'Cable' }).map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === LED.m}">${t} ${n[k]}</button>`).join('');
  const rank = linkRank, by = LED.by === 'top' && q ? 'ms' : LED.by;
  const rows = LIVE.filter(E => (LED.m === 'all' || KIND(E) === LED.m) && q.split(' ').every(w => !w || words(E).includes(w))).sort(rank[by]), show = LED.all ? rows : rows.slice(0, 10);
  for (const b of document.querySelectorAll('#ledhead [data-by]')) b.setAttribute('aria-pressed', b.dataset.by === by); $('ledsum').textContent = rows.length ? `${show.length < rows.length ? show.length + ' of ' : ''}${rows.length} link${rows.length === 1 ? '' : 's'}, ${{ top: 'main cities first', ms: 'fastest first', name: 'by name', bw: 'highest bandwidth first' }[by]}` : '';
  $('ledger').innerHTML = show.map(linkRow).join('') || '<p class="none">Nothing found. Try a city, a cable name or a company.</p>';
  $('ledall').hidden = LED.all || rows.length <= show.length; $('ledall').textContent = `Show all ${rows.length}`;
  $('ledsay').textContent = linkSay(); const n5 = {}; for (const E of LIVE) n5[proof(E)] = (n5[proof(E)] || 0) + 1; for (const e of document.querySelectorAll('.kinds5 [data-n]')) e.textContent = n5[e.dataset.n] || 0;
}
function ledgers() {
  $('ledger').addEventListener('toggle', e => { const d = e.target; if (!d.open || d.children.length > 1) return; const E = EDGES[+d.dataset.i], v = document.createElement('div'); v.className = 'more'; v.innerHTML = `${E.op ? `<p>${esc(E.op)}</p>` : ''}${prov(E)}<button type="button" class="see" data-p="${E.a}-${E.b}" ${city[E.a] && city[E.b] ? '' : 'hidden'}>Show on map</button>`; d.append(v); }, true);
  $('ledkind').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) { LED.m = k; LED.all = false; ledger(); document.querySelector(`#ledkind [data-k=${k}]`).focus({ preventScroll: true }); } };
  $('ledhead').onclick = e => { const k = e.target.closest('button')?.dataset.by; if (k) { LED.by = LED.by === k ? 'top' : k; ledger(); } };
  $('ledq').oninput = e => { LED.q = e.target.value; LED.all = false; ledger(); }; $('ledall').onclick = () => { LED.all = true; ledger(); $('ledger').querySelector('details:nth-child(11) summary')?.focus({ preventScroll: true }); };
}
function contents() { // the bar with the parts of the page: it shows the current part, and on phones it steps aside while the reader scrolls down
  const T = $('toc'), A = [...T.children], S0 = A.map(a => document.querySelector(a.hash)); let y0 = scrollY;
  const here = () => { let k = 0; S0.forEach((s, i) => { if (s.getBoundingClientRect().top <= innerHeight * .35) k = i; }); A.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')); const a = A[k]; if (T.scrollWidth > T.clientWidth) T.scrollLeft = a.offsetLeft - (T.clientWidth - a.offsetWidth) / 2; };
  const io = new IntersectionObserver(here, { rootMargin: '-35% 0px -64% 0px' }); S0.forEach(s => io.observe(s)); here();
  addEventListener('scroll', () => { const y = scrollY; T.classList.toggle('on', y > innerHeight * .5); if (Math.abs(y - y0) > 8) { T.classList.toggle('away', y > y0 && y > innerHeight * .5); y0 = y; } }, { passive: true });
  T.addEventListener('focusin', () => T.classList.remove('away')); $('tomap').onclick = e => { e.preventDefault(); toStage(true); };
}
function below() {
  for (const s of document.querySelectorAll('.fit')) s.textContent = { sea: Math.round((DETOUR.sea - 1) * 100), land: Math.round((DETOUR.land - 1) * 100), n: FIT.n, lo: FIT.lo, hi: FIT.hi }[s.dataset.v];
  $('airall').onclick = () => { $('airlist').classList.add('all'); $('airall').hidden = true; $('airlist').querySelector(`li:nth-child(${innerWidth <= 560 ? 7 : 9}) :is(button,a)`)?.focus({ preventScroll: true }); }; airList(); $('airtabs').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) { airTab = k; airList(); document.querySelector(`#airtabs [data-k=${k}]`).focus({ preventScroll: true }); } };
  $('fade').innerHTML = '<p>Signal left after 1 km of very heavy rain, calculated for 50 mm an hour<sup data-f="rain-80ghz"></sup></p>' + [[6, .35], [11, 2.05], [18, 4.9], [23, 7], [80, 18.9]].map(([f, d]) => { const p = 100 * 10 ** (-d / 10); return `<div><b>${f} GHz</b><u><i style="width:${p.toFixed(1)}%"></i></u><em>${p < 10 ? p.toFixed(1) : Math.round(p)}%<small>${d} dB per km</small></em></div>`; }).join('');
  document.querySelectorAll('.sunny dd').forEach((d, k) => { const n = [350, 175, 8][k]; d.insertAdjacentHTML('beforeend', `<svg class="fl" viewBox="0 0 50 ${Math.ceil(n / 50)}" aria-hidden="true"><path d="${[...Array(n)].map((_, i) => `M${i % 50 + .5} ${(i / 50 | 0) + .5}h0`).join('')}"/></svg>`); }); document.querySelector('.sunny dl').insertAdjacentHTML('afterend', '<p class="dots">One dot is one flare in an 11-year cycle.</p>');
  $('allsrc').ontoggle = () => { if ($('srcs').children.length) return; $('srcs').innerHTML = [...allSrc()].sort((p, q) => p[1].localeCompare(q[1], 'en', { numeric: true })).map(([u, t]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join(''); }; $('lag').oninput = space; $('aim').onclick = e => { const b = e.target.closest('button'); if (!b) return; aim = +b.dataset.n; for (const q of $('aim').children) q.setAttribute('aria-pressed', q === b); space(); }; space(); metro(); tokyo(); race(); scale(); orb(); gridKeys(); ledgers(); ledger(); learn(); for (const q of document.querySelectorAll('.story .trio p,.cost .lede,.cost .trio p,.media .lede,#tracks p,#bandwidth .trio p,.metro .lede,.rainy p,.sunny p,.facts p')) gloss(q); contents();
}

// ---------- start
const ASSETS = window.ATLAS || {}; // the offline copy carries its pictures inside the page
async function pull(k, step, tries = 3) {
  let r; try { r = await fetch(ASSETS[k] || k + '.webp'); if (!r.ok) throw Error(k); } catch (e) { if (tries < 2) throw e; await new Promise(ok => setTimeout(ok, 400)); return pull(k, step, tries - 1); } if (!step || !r.body) return createImageBitmap(await r.blob());
  const rd = r.body.getReader(), ch = []; for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); step(value.length); } return createImageBitmap(new Blob(ch, { type: 'image/webp' }));
}
async function load() { // a light Earth first, the sharp one afterwards
  const names = ['sdf', 'elev', 'shade', 'night'], got = {}; let n = 0; await Promise.all(names.map(async k => { got[k] = await pull(k + '-s', d => { n += d; $('load').textContent = `Loading the Earth, ${Math.min(99, Math.round(n / 4100))}%`; }); }));
  relief.c = relief.read(got.sdf); relief.e = relief.read(got.elev);
  for (const E of EDGES) if (E.m === 'fib') { E.shore = []; let w = relief.land(...E.pts[0]); const L = E.pts.map(p => relief.land(...p)); for (let i = 1; i < L.length; i++) if (L[i] !== w) { let j = i; while (j < L.length && L[j] === L[i]) j++; if (E.cum[Math.min(j, L.length - 1)] - E.cum[i] > 45) { E.shore.push(i); w = L[i]; } else i = j - 1; } }
  if (earth.gl) { for (const k of names) earth.setTex(k, got[k]); earth.ok = true; } $('load').hidden = true;
}
const still = () => new Promise(ok => { const f = () => fly ? setTimeout(f, 120) : ok(); setTimeout(f, 300); });
const script = (name, has) => has() ? Promise.resolve() : new Promise((ok, no) => { const q = document.createElement('script'); q.src = name; q.onload = ok; q.onerror = no; document.head.append(q); });
async function sharpen() {
  script('facts.js', () => window.FACTS).then(() => { const y = $('card').scrollTop; card(); $('card').scrollTop = y; ledger(); airList(); notes(); }).catch(() => console.warn('The source list did not load'));
  await script('geo.js', () => typeof GEO !== 'undefined'); unpack(); dirty = true; metro(); tokyo(); 
  if (!earth.gl) return; const max = earth.gl.getParameter(earth.gl.MAX_TEXTURE_SIZE), lean = navigator.connection?.saveData, big = max >= 8192 && !lean && Math.max(innerWidth, innerHeight) > 1000;
  for (const [k, on] of [['night', !lean], ['sdf', max >= 8192 && !lean], ['shade', big]]) if (on) { const b = await pull(k + '-l'); await still(); earth.setTex(k, b); b.close?.(); dirty = true; }
}
{
  for (const m of ['trade', 'shock', 'radio']) { const v = keep('view-' + m) ?? (m === 'trade' ? keep('view') : null); if (v !== null) S.views[m] = +v ? 1 : 0; } S.sats = keep('sats') !== '0'; S.deep = keep('deep') === '1'; S.air = keep('air') !== '0'; arrange(); moveSats(0); menu(); readHash(); autoView(); cam.m = S.view; cam.r = 0;
  try { earth.init(gcv); } catch (e) { earth.gl = null; console.error(e); } size(); solve(); Object.assign(cam, home(), { lon: city[S.a].lon - 60 }); inputs(); scrub(); hint(); playBtn(); matrix(); update(); below(); sec?.scrollIntoView({ behavior: 'instant' }); sec = null; booted = true;
  gcv.addEventListener('webglcontextlost', e => { e.preventDefault(); earth.ok = false; }); gcv.addEventListener('webglcontextrestored', () => { earth.tex = {}; earth.init(gcv); load().then(() => { dirty = true; sharpen().catch(() => {}); }); });
  const ro = new ResizeObserver(() => { size(); storyRoom(); }); ro.observe($('stage')); const jo = new ResizeObserver(() => { if (J && $('jbox').clientWidth !== J.w) drawJourney(); }); jo.observe($('jbox')); const io = new IntersectionObserver(e => { seen = e.some(q => q.isIntersecting) || e[0].isIntersecting; }); io.observe($('hero'));
  load().then(() => { const t = S.t; update(false); S.t = Math.min(t, R.T || t); dirty = true; sharpen().catch(e => console.warn('The sharper map did not load', e)); }).catch(e => { $('load').textContent = 'The picture of the Earth didn’t load. The links and numbers still work.'; console.error(e); }); document.fonts?.ready.then(() => { drawJourney(); dirty = true; });
  requestAnimationFrame(tick); setInterval(() => { S.sun = sunAt(Date.now()); dirty = true; }, 60000);
}
