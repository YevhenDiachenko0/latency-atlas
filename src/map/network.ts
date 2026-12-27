import { DATA } from '../data/index.ts';
import { RE, wrap } from '../model/geometry.ts';
import { EDGES, MED, SCEN, where, works } from '../model/routes.ts';
import { glow, nx, o1 } from '../ui/canvas.ts';
import { $, FONT, wide } from '../ui/dom.ts';
import { live, S } from '../ui/state.ts';
import { wishDead } from '../ui/update.ts';
import { relief } from './earth.ts';
import { result } from './effects.ts';
import { mast, rack, tower } from './icons.ts';
import { drawLand, SEAS } from './land.ts';
import { cam, project } from './projection.ts';

// ---------- static map layer
export const split = (d) => cam.m < 1 && Math.abs(o1.d - d) > Math.PI; // two neighbours on opposite edges of the flat map
export function trace(c, P, lift = 0) {
  let pen = false,
    ld = 0;
  c.beginPath();
  for (const p of P) {
    project(p.lon ?? p[0], p.lat ?? p[1], (p.alt || 0) * lift, o1);
    if (!o1.v || (pen && split(ld))) {
      pen = false;
      if (!o1.v) continue;
    }
    pen ? c.lineTo(o1.x, o1.y) : c.moveTo(o1.x, o1.y);
    pen = true;
    ld = o1.d;
  }
}
const legPts = (r, i) => r.P.filter((p) => p.li === i);
export let UI = [];
export const hit = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
export function measureUI() {
  const st = $('stage').getBoundingClientRect();
  UI = ['brand', 'rtitle', 'ask', 'mode', 'hint', ...(wide.matches ? ['journey', 'tools', 'card'] : [])]
    .map((i) => {
      const q = $(i).getBoundingClientRect();
      return [q.left - st.left - 6, q.top - st.top - 4, q.width + 12, q.height + 8];
    })
    .filter((b) => b[2] > 12);
  const hd = $('head').getBoundingClientRect();
  UI.push([0, 0, hd.right - st.left + 12, hd.bottom - st.top + 8]);
  if (wide.matches) UI.push([0, st.height - 44, st.width, 44]);
  if (S.mode !== 'trade' || !live.R.sat || !wide.matches) return;
  {
    const q = $('journey').getBoundingClientRect();
    UI.push([14, q.top - st.top - 46, 370, 40]);
  }
}
export function drawNet() {
  const c = nx;
  c.setTransform(live.dpr, 0, 0, live.dpr, 0, 0);
  c.clearRect(0, 0, cam.w, cam.h);
  c.lineJoin = c.lineCap = 'round';
  const trade = S.mode === 'trade',
    radio = S.mode === 'radio';
  drawLand(c);
  // every link in the data, dimmed when a pair is in focus
  for (const E of EDGES) {
    if (E.stops || E.path || (radio && E.m !== 'fib') || (!S.air && !radio && E.m !== 'fib')) continue;
    if (trade && E.m === 'hf') continue;
    const down = !works(E, SCEN[S.sc]);
    c.globalAlpha = (down ? 0.1 : E.m === 'fib' ? 0.3 : 0.55) * (trade ? 0.62 : radio ? 0.4 : 1);
    c.strokeStyle = MED[E.m].c;
    c.lineWidth = E.m === 'fib' ? 1 : 1.2;
    trace(c, E.pts);
    c.stroke();
  }
  c.globalAlpha = 1;
  if (trade) {
    const q = (k) => (S.pick ? 0.22 : 1) * (S.look && S.look !== k ? 0.18 : 1);
    if (live.R.wish) paintWish(c, live.R.wish, q('wish') * (wishDead(live.R.wish) ? 0.3 : 1));
    paintRoute(c, live.R.light, q('light'));
    paintRoute(c, live.R.glass, q('glass'));
    if (live.R.dead) paintRoute(c, live.R.dead, 0.3 * q('air'));
    if (live.R.best !== live.R.glass) paintRoute(c, live.R.best, q('air'));
  }
  if (radio)
    for (const k of ['hy', 'mw', 'hf'])
      for (const r of live.R.air) {
        const E = r.legs[0].E;
        if ((E.hy ? 'hy' : E.m) === k) paintRoute(c, r, works(E, SCEN[S.sc]) ? 1 : 0.16);
      }
  c.globalAlpha = 1;
  cityMarks(c);
}
function paintWish(c, r, a) {
  // a radio link that nobody is known to run: thin dashes only
  const hf = r.legs[0].m === 'hf';
  c.strokeStyle = MED[r.legs[0].m].c;
  if (!hf) {
    c.globalAlpha = 0.28 * a;
    c.lineWidth = 6;
    trace(c, r.P);
    c.stroke();
    c.globalAlpha = 1;
    return;
  }
  c.globalAlpha = 0.8 * a;
  c.lineWidth = 1.5;
  c.setLineDash([3, 6]);
  trace(c, r.P, 1);
  c.stroke();
  c.setLineDash([]);
  c.globalAlpha = 1;
}
function paintRoute(c, r, a = 1) {
  if (!r) return;
  r.legs.forEach((l, i) => {
    const P = legPts(r, i),
      col = MED[l.m].c;
    c.globalAlpha = a;
    c.strokeStyle = col;
    if (l.m === 'light') {
      c.setLineDash([1.5, 7]);
      c.lineWidth = 1.8;
      c.globalAlpha = a * 0.8;
      trace(c, P);
      c.stroke();
      c.setLineDash([]);
      return;
    }
    if (l.m === 'hf') {
      // ground shadow, then the hops
      c.globalAlpha = a * 0.3;
      c.lineWidth = 1.2;
      trace(c, P);
      c.stroke();
      c.globalAlpha = a * 0.22;
      c.lineWidth = 8;
      trace(c, P, 1);
      c.stroke();
      c.globalAlpha = a;
      c.lineWidth = 2.2;
      trace(c, P, 1);
      c.stroke();
      for (let h = 1; h < l.hops; h++) {
        const p = where(r, l.t0 + (l.ms * h) / l.hops);
        project(p.lon, p.lat, 0, o1);
        if (o1.v) {
          c.globalAlpha = a * 0.8;
          c.lineWidth = 1.2;
          for (const q of [4, 8, 12]) {
            c.beginPath();
            c.ellipse(o1.x, o1.y, q, q * 0.45, 0, 0, 7);
            c.stroke();
            c.globalAlpha *= 0.6;
          }
        }
      }
      for (const p of [P[0], P[P.length - 1]]) {
        project(p.lon, p.lat, 0, o1);
        if (o1.v) {
          c.globalAlpha = a;
          mast(c, o1.x, o1.y - 7, 20);
        }
      }
      c.globalAlpha = 1;
      return;
    }
    c.globalAlpha = a * (l.E.hy && S.mode === 'radio' ? 0.06 : 0.2);
    c.lineWidth = 9;
    trace(c, P);
    c.stroke();
    c.globalAlpha = a;
    c.lineWidth = 2.4;
    trace(c, P);
    c.stroke();
    if (l.E.hy) {
      c.strokeStyle = MED.mw.c;
      c.setLineDash([6, 9]);
      trace(c, P);
      c.stroke();
      c.setLineDash([]);
      c.strokeStyle = col;
    }
    const pxkm = cam.k / RE;
    if (l.m === 'mw') {
      const hop = l.E.geo / l.hops,
        st = Math.max(1, Math.ceil(17 / (hop * pxkm))),
        sz = Math.max(9, Math.min(24, hop * st * pxkm * 0.8));
      if (l.E.geo * pxkm > (S.mode === 'radio' ? 60 : 30))
        for (let h = 0; h <= l.hops; h += st) {
          const p = where(r, l.t0 + (l.ms * h) / l.hops);
          if (h && h < l.hops && relief.c && !relief.land(p.lon, p.lat)) continue;
          project(p.lon, p.lat, 0, o1);
          if (o1.v) tower(c, o1.x, o1.y, sz);
        }
    } else {
      // landing stations where the cable meets the coast
      const E = l.E;
      if (E.shore)
        for (const s of E.shore) {
          project(E.pts[s][0], E.pts[s][1], 0, o1);
          if (o1.v) {
            c.fillStyle = '#071d33';
            c.strokeStyle = col;
            c.lineWidth = 1.6;
            c.beginPath();
            c.rect(o1.x - 3.5, o1.y - 3.5, 7, 7);
            c.fill();
            c.stroke();
          }
        }
    }
  });
  c.globalAlpha = 1;
}
export let hits = [];
export let LAB = [];
function tells() {
  // the longest blocked leg of each kind, shortwave that works in the rain, and the theoretical link
  if (S.mode !== 'trade' || S.pick || !S.air || !live.R.best) return [];
  const o = [],
    big = (r, ok) => r.legs.filter(ok).sort((p, q) => q.len - p.len)[0];
  if (live.R.dead)
    for (const m of ['hf', 'mw']) {
      const l = big(
        live.R.dead,
        (l) => (m === 'hf' ? l.m === 'hf' : l.m === 'mw' || l.E.hy) && !works(l.E, SCEN[S.sc]),
      );
      if (l) o.push([live.R.dead, l, m === 'hf' ? 'storm blocks shortwave' : 'rain blocks the towers', true]);
    }
  if (S.sc === 'rain') {
    const l = big(live.R.best, (l) => l.m === 'hf');
    if (l) o.push([live.R.best, l, 'shortwave passes through rain', false]);
  }
  if (live.R.wish && live.R.wish.legs[0].m === 'hf')
    o.push([
      live.R.wish,
      live.R.wish.legs[0],
      wishDead(live.R.wish) ? 'shortwave, in theory: storm blocks it' : 'shortwave, in theory',
      false,
    ]);
  return o;
}
function cityMarks(c) {
  const boxes = UI.slice(),
    dots = [],
    way = [];
  hits = [];
  LAB = [];
  const trade = S.mode === 'trade',
    ends = trade ? [S.a, S.b] : S.mode === 'radio' ? [] : [S.a],
    must =
      trade && live.R.best
        ? [
            ...ends,
            ...[live.R.best, live.R.glass].flatMap((r) => r.legs.flatMap((l) => [l.from, l.to, ...(l.E.stops || [])])),
          ]
        : S.mode === 'radio'
          ? ['nyc', 'lon', 'chi', 'fra', 'tyo']
          : ends;
  const rank = (t) => (ends.includes(t.id) ? 0 : must.includes(t.id) ? 0.5 : t.tier),
    list = DATA.cities
      .map((t) => {
        project(t.lon, t.lat, 0, o1);
        return { t, x: o1.x, y: o1.y, v: o1.v, n: rank(t) };
      })
      .filter(
        (q) =>
          q.v &&
          q.x > -20 &&
          q.x < cam.w + 20 &&
          q.y > -20 &&
          q.y < cam.h + 20 &&
          (q.n === 0 || !UI.some((b) => hit([q.x - 3, q.y - 3, 6, 6], b))),
      )
      .sort((p, q) => p.n - q.n);
  for (const q of list)
    (q.n === 0 ? boxes : dots).push(q.n === 0 ? [q.x - 12, q.y - 12, 24, 24] : [q.x - 4, q.y - 4, 8, 8]);
  if (trade)
    for (const [r, lift] of [
      [live.R.best, 1],
      [live.R.glass, 0],
      [live.R.light, 0],
      [live.R.wish, 1],
    ]) {
      let lx = -99,
        ly = -99;
      if (r)
        for (const p of r.P) {
          project(p.lon, p.lat, p.alt * lift, o1);
          if (o1.v && Math.hypot(o1.x - lx, o1.y - ly) > 11) {
            way.push(Object.assign([o1.x - 5, o1.y - 5, 10, 10], { r }));
            lx = o1.x;
            ly = o1.y;
          }
        }
    } // names keep off the routes
  const lit = way.slice(),
    sky0 = live.R.live && (live.R.first ??= live.R.live);
  if (trade && sky0)
    for (const p of sky0.P) {
      // the first chain only, so that names stay still when the satellites change
      project(p.lon, p.lat, p.alt, o1);
      if (o1.v) lit.push([o1.x - 6, o1.y - 6, 12, 12]);
    }
  if (trade && sky0)
    for (const q of sky0.N.slice(1, -1)) {
      project(q[0], q[1], q[2], o1);
      if (o1.v) lit.push([o1.x - 20, o1.y - 9, 40, 18]);
    }
  for (const [r, l, text, cross] of tells()) {
    // what the weather does, written on the link itself
    const font = `600 12.5px ${FONT}`,
      col = l.m === 'hf' ? '#ffc997' : '#ff9db8';
    c.font = font;
    const w = c.measureText(text).width;
    let best = null;
    for (const f of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
      const p = where(r, l.t0 + l.ms * f);
      project(p.lon, p.lat, p.alt, o1);
      if (!o1.v) continue;
      const { x, y } = o1;
      if (boxes.some((z) => hit([x - 9, y - 9, 18, 18], z))) continue;
      for (const [u, v] of [
        [x + 15, y + 4],
        [x - 15 - w, y + 4],
        [x - w / 2, y - 17],
        [x - w / 2, y + 27],
        [x + 8, y - 13],
        [x - 8 - w, y - 13],
        [x + 8, y + 22],
        [x - 8 - w, y + 22],
      ]) {
        const b = [u - 5, v - 14, w + 10, 20];
        if (u < 8 || u + w > cam.w - 8 || v < 16 || v > cam.h - 10 || boxes.some((z) => hit(b, z))) continue;
        const cost = lit.reduce((n, z) => n + hit(b, z), 0) + Math.abs(f - 0.5);
        if (!best || cost < best.cost) best = { cost, x, y, u, v };
      }
    }
    if (!best || (!cross && best.cost > 6)) continue;
    const { x, y, u, v } = best;
    if (cross) {
      c.globalAlpha = 1;
      c.fillStyle = '#071d33';
      c.strokeStyle = col;
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(x, y, 9, 0, 7);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(x - 3.6, y - 3.6);
      c.lineTo(x + 3.6, y + 3.6);
      c.moveTo(x + 3.6, y - 3.6);
      c.lineTo(x - 3.6, y + 3.6);
      c.stroke();
      boxes.push([x - 10, y - 10, 20, 20]);
    }
    boxes.push([u - 4, v - 13, w + 8, 18]);
    LAB.push({ n: text, x: u, y: v, font, col, b: [u - 4, v - 14, w + 8, 20] });
  }
  for (const { t, x, y, n } of list) {
    const end = n === 0,
      hot = end || S.hover === t.id;
    hits.push([t.id, x, y]);
    if (end) {
      glow(c, x, y, 34, '#ffffff');
      c.fillStyle = '#071d33';
      c.strokeStyle = '#fff';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 10, 0, 7);
      c.fill();
      c.stroke();
      rack(c, x, y, 10);
    } else {
      const s = t.tier === 1 ? 3.2 : 2.4;
      glow(c, x, y, s * 4, '#ffffff');
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x, y, hot ? 5 : s, 0, 7);
      c.fill();
    }
    if (n === 3 && cam.k < 260 && !hot) continue;
    const sz = end ? 15 : t.tier === 1 ? 13 : 12,
      font = `${end ? 700 : t.tier === 1 ? 600 : 450} ${sz}px ${FONT}`;
    c.font = font;
    const w = c.measureText(t.n).width,
      g = end ? 16 : 9,
      d = g * 0.8,
      spots = [
        [x + g, y + 5, 1, 0],
        [x - g - w, y + 5, -1, 0],
        [x - w / 2, y - g - 2, 0, -1],
        [x - w / 2, y + g + sz - 1, 0, 1],
        [x + d, y - d, 0.7, -0.7],
        [x - d - w, y - d, -0.7, -0.7],
        [x + d, y + d + sz * 0.8, 0.7, 0.7],
        [x - d - w, y + d + sz * 0.8, -0.7, 0.7],
      ];
    if (end && trade && live.R.best) {
      const p = where(live.R.best, live.R.best.ms * (t.id === S.a ? 0.12 : 0.88)),
        up = live.R.best.legs[t.id === S.a ? 0 : live.R.best.legs.length - 1].m !== 'fib';
      project(p.lon, p.lat, 0, o1);
      const dx = o1.x - x,
        dy = o1.y - y,
        L = Math.hypot(dx, dy) || 1,
        bad = (s) => (s[2] * dx + s[3] * dy) / L + (up && s[3] < 0 ? 0.7 : 0) + (s[2] && s[3] ? 0.15 : 0);
      spots.sort((u, v) => bad(u) - bad(v));
    }
    const free = spots
        .map(([px, py]) => [px, py, [px - 3, py - sz, w + 6, sz + 5]])
        .filter(([, , b]) => b[0] > 4 && b[0] + b[2] < cam.w - 4 && b[1] > 0 && b[1] + b[3] < cam.h),
      over = (b, l) =>
        l.reduce(
          (s, q) =>
            s +
            Math.max(0, Math.min(b[0] + b[2], q[0] + q[2]) - Math.max(b[0], q[0])) *
              Math.max(0, Math.min(b[1] + b[3], q[1] + q[3]) - Math.max(b[1], q[1])),
          0,
        );
    let put = free.find(
      ([, , b]) =>
        !boxes.some((q) => hit(b, q)) &&
        (hot || !way.some((q) => hit(b, q))) &&
        (n < 2 || hot || !dots.some((q) => hit(b, q))),
    );
    if (!put && (n < 1 || hot))
      put = free.map((q) => [...q, over(q[2], boxes) * 4 + over(q[2], way)]).sort((p, q) => p[3] - q[3])[0];
    if (!put || (n === 0.5 && put[3] > 260)) continue;
    boxes.push(put[2]);
    LAB.push({
      id: t.id,
      n: t.n,
      x: put[0],
      y: put[1],
      font,
      col: hot || t.tier === 1 ? '#fff' : '#d3e5f3',
      end,
      b: [put[0] - 4, put[1] - sz - 2, w + 8, sz + 9],
    });
    if (end && trade && t.id === S.b && live.R.best) {
      live.RES = result(LAB[LAB.length - 1], x, y);
      boxes.push(live.RES.b);
      LAB.push({ n: '', x: 0, y: 0, font, col: '#fff', b: live.RES.b });
    }
  }
  // what the dotted line is; no name when the cable or the towers lie on top of it
  const gap = () => {
    let s = 0;
    for (const f of [0.25, 0.5, 0.75]) {
      const p = where(live.R.light, live.R.light.ms * f);
      project(p.lon, p.lat, 0, o1);
      const { x, y } = o1;
      let m = 1e9;
      for (const [r, k] of [
        [live.R.glass, 0],
        [live.R.best, 1],
      ])
        for (const q of r.P) {
          project(q.lon, q.lat, q.alt * k, o1);
          if (o1.v) m = Math.min(m, Math.hypot(o1.x - x, o1.y - y));
        }
      s += m / 3;
    }
    return s;
  };
  const far = (x, y) => {
    let own = 1e9,
      other = 1e9;
    for (const z of lit) {
      const d = Math.hypot(z[0] + z[2] / 2 - x, z[1] + z[3] / 2 - y);
      if (z.r === live.R.light) own = Math.min(own, d);
      else other = Math.min(other, d);
    }
    return own < other;
  }; // a name stands only where its own line is the nearest one
  if (trade && live.R.light && gap() >= 6)
    place: for (const s of ['light limit']) {
      c.font = `italic 400 12.5px ${FONT}`;
      const w = c.measureText(s).width;
      for (const f of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82, 0.3, 0.7, 0.22, 0.78]) {
        const p = where(live.R.light, live.R.light.ms * f);
        project(p.lon, p.lat, 0, o1);
        if (!o1.v) continue;
        const { x, y } = o1,
          q = [
            [x + 9, y - 8],
            [x - w - 9, y - 8],
            [x + 9, y + 18],
            [x - w - 9, y + 18],
          ].find(
            ([a, b]) =>
              a > 6 &&
              a + w < cam.w - 6 &&
              ![...boxes, ...lit, ...dots].some((z) => hit([a - 3, b - 12, w + 6, 16], z)) &&
              far(a + w / 2, b - 4),
          );
        if (q) {
          boxes.push([q[0], q[1] - 12, w, 16]);
          LAB.push({
            n: s,
            x: q[0],
            y: q[1],
            font: c.font,
            col: 'rgba(255,255,255,.82)',
            b: [q[0] - 3, q[1] - 13, w + 6, 18],
          });
          break place;
        }
      }
    }
  // seas, set in italic as on a chart
  c.textAlign = 'center';
  c.fillStyle = 'rgba(160,212,240,.42)';
  const zs = Math.max(12, Math.min(19, cam.k / 26));
  c.font = `italic 400 ${zs}px ${FONT}`;
  if ('letterSpacing' in c) c.letterSpacing = '2px';
  boxes.push(...dots);
  if (S.mode === 'radio')
    for (const r of live.R.air)
      for (const p of r.P) {
        project(p.lon, p.lat, p.alt, o1);
        if (o1.v) lit.push([o1.x - 5, o1.y - 5, 10, 10]);
      }
  const sea = {};
  boxes.push(...lit);
  if (cam.k < 1500)
    for (const [n, lo, la] of SEAS) {
      // each name once per 420 pixels, at the first anchor with free water around it
      project(lo, la === 71 && cam.m > 0.5 ? 80 : la, 0, o1);
      const { x, y } = o1,
        sw = c.measureText(n).width + 24;
      if (
        !o1.v ||
        (sea[n] || []).some((q) => Math.abs(q - x) < 420) ||
        (cam.m > 0.5 && lo === 165 && Math.abs(wrap(cam.lon + 170)) < 65)
      )
        continue;
      if (
        x - sw / 2 < 0 ||
        x + sw / 2 > cam.w ||
        boxes.some((b) => hit([x - sw / 2, y - zs, sw, zs * 1.4], b)) ||
        (cam.m > 0.5 && Math.hypot(x - cam.cx + cam.k * cam.ox, y - cam.cy - cam.k * cam.oy) > cam.k * 0.8)
      )
        continue;
      c.fillText(n, x, y);
      (sea[n] ??= []).push(x);
    }
  if ('letterSpacing' in c) c.letterSpacing = '0px';
}
