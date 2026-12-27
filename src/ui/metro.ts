import { AIR, C, km, RAD } from '../model/geometry.ts';
import { $, calm } from './dom.ts';

const METRO = {
  // one-way microseconds: radio, then fibre
  nj: {
    n: 'New Jersey',
    p: {
      m: [41.0803, -74.1547, 'Mahwah', 'NYSE', 'r'],
      s: [40.7776, -74.0709, 'Secaucus', 'Cboe and others', 'r'],
      c: [40.584, -74.242, 'Carteret', 'Nasdaq', 'l'],
    },
    l: [
      ['m', 's', 117, 187, 1],
      ['s', 'c', 87, 149.5, 1],
      ['m', 'c', 192, 320, -1, 'about 190'],
    ],
  },
  ldn: {
    n: 'London',
    p: {
      s: [51.5232, -0.6292, 'Slough', 'Cboe Europe', 'l'],
      l: [51.5116, -0.0021, 'Docklands', 'London Stock Exchange', 'b'],
      b: [51.576, 0.4886, 'Basildon', 'ICE Futures', 'r'],
    },
    l: [
      ['s', 'l', 163, 251, -1],
      ['s', 'b', 271, 0, 1],
      ['l', 'b', 0, 253, -1],
    ],
  },
};
const ruler10 = (sc, H) =>
  `<path d="M22 ${H - 26}v7h${((10 * sc) / 111.2).toFixed(1)}v-7" fill="none" stroke="#fff" stroke-width="1.5"/><text x="${(32 + (10 * sc) / 111.2).toFixed(1)}" y="${H - 18}" class="ts">10 km, light needs 33 µs</text>`; // distance and time on one bar
export function metro() {
  // small maps with dots that run at true relative speed: 1 microsecond is shown as 16 milliseconds
  const phone = innerWidth <= 560;
  for (const k in METRO) {
    const W = phone ? 380 : 620,
      H = phone ? (k === 'ldn' ? 300 : 440) : k === 'ldn' && innerWidth <= 960 ? 340 : 470,
      Q = METRO[k],
      ids = Object.keys(Q.p),
      xy = {},
      ldn = k === 'ldn',
      la0 = ids.reduce((t, i) => t + Q.p[i][0], 0) / ids.length,
      f = Math.cos(la0 * RAD),
      lons = ids.map((i) => Q.p[i][1] * f),
      lats = ids.map((i) => Q.p[i][0]),
      sc = ldn
        ? (W - 130) / (Math.max(...lons) - Math.min(...lons))
        : (H - 130) / (Math.max(...lats) - Math.min(...lats)),
      mx0 = (Math.max(...lons) + Math.min(...lons)) / 2,
      my0 = (Math.max(...lats) + Math.min(...lats)) / 2,
      X = (lo, la) => [W / 2 + (lo * f - mx0) * sc, H / 2 - (la - my0) * sc - (ldn ? (phone ? 26 : 50) : 0)];
    ids.forEach((id) => (xy[id] = X(Q.p[id][1], Q.p[id][0])));
    let o = '';
    if (typeof GEO !== 'undefined') {
      const path = (a, z) => {
        let x = 0,
          y = 0,
          d = '';
        for (let i = 0; i < a.length; i += 2) {
          x += a[i];
          y += a[i + 1];
          d +=
            (i ? 'L' : 'M') +
            X(x / 1000, y / 1000)
              .map((v) => v.toFixed(1))
              .join(' ');
        }
        return d + z;
      };
      o += `<path class="land" d="${GEO.m[k].l.map((a) => path(a, 'Z')).join('')}"/><path class="riv" d="${GEO.m[k].r.map((a) => path(a, '')).join('')}"/>`;
    }
    for (const [a, b, mw, fb, side, say] of Q.l) {
      const [p, q] = [xy[a], xy[b]],
        L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        nx = ((q[1] - p[1]) / L) * side,
        ny = (-(q[0] - p[0]) / L) * side,
        bow = fb ? Math.min(46, 16 + L * 0.16) : 0,
        mx = (p[0] + q[0]) / 2,
        my = (p[1] + q[1]) / 2,
        F = `M${p} Q${mx + nx * bow * 2} ${my + ny * bow * 2} ${q}`,
        D = `M${p} L${q}`,
        dot = (path, us, col) =>
          calm
            ? ''
            : `<circle r="5.500" fill="#fff" stroke="${col}" stroke-width="2.500"><animateMotion dur="${us * 16}ms" repeatCount="indefinite" path="${path}"/></circle>`;
      if (fb) o += `<path d="${F}" class="f"/>${dot(F, fb, '#8fd3ff')}`;
      if (mw) o += `<path d="${D}" class="m"/>${dot(D, mw, '#ff5c8a')}`;
      const lx = mx + nx * (bow + 9),
        ly = my + ny * (bow + 9),
        an = Math.abs(nx) < 0.5 ? 'middle' : nx > 0 ? 'start' : 'end';
      if (L > 60)
        o += `<text x="${lx}" y="${ly + (ny < -0.5 ? (mw && fb ? -20 : 0) : ny > 0.5 ? (phone && ldn ? 45 : 14) : -4)}" text-anchor="${an}">${fb ? `<tspan class="tf">${fb} µs</tspan>` : ''}${mw ? `<tspan x="${lx}" dy="${fb ? 20 : 0}" class="tm">${say || mw} µs</tspan>` : ''}</text>`;
    }
    for (const id of ids) {
      const [, , t, d, side] = Q.p[id],
        [x, y] = xy[id],
        [dx, dy, an] = {
          r: [17, 0, 'start'],
          l: [-17, 0, 'end'],
          t: [0, phone ? -106 : -58, 'middle'],
          b: [0, 34, 'middle'],
        }[ldn && 'lr'.includes(side) ? 'b' : side];
      if (side === 't') o += `<path d="M${x} ${y - 12}V${y - (phone ? 82 : 34)}" stroke="#fff"/>`;
      o += `<rect x="${x - 8}" y="${y - 10}" width="16" height="20" rx="3" class="r"/><path d="M${x - 4} ${y - 4}h5M${x - 4} ${y}h5M${x - 4} ${y + 4}h5" class="r2"/><text x="${x + dx}" y="${y + dy}" text-anchor="${an}"><tspan class="tb">${t}</tspan><tspan x="${x + dx}" dy="17" class="ts">${d}</tspan></text>`;
    }
    o += ruler10(sc, H);
    $('metro-' + k).innerHTML =
      `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${Q.n}: ${Q.l.map((l) => `${Q.p[l[0]][2]} to ${Q.p[l[1]][2]}, ${[l[2] && (l[5] || l[2]) + ' microseconds by radio', l[3] && l[3] + ' microseconds by cable'].filter(Boolean).join(', ')}`).join('. ')}">${o}</svg><ul class="key"><li><i style="background:#ff5c8a"></i>${ldn ? 'Radio' : 'Radio or laser'}</li><li><i style="background:#8fd3ff"></i>Cable</li></ul>`;
  }
}
const BAY = {
  // towers around Tokyo Bay: places, lines and shortwave stations
  p: {
    land: [139.9754, 35.0058, 'Cable landing', 'Minamiboso', 'r'],
    toy: [139.7928, 35.6485, 'Toyosu', 'exchange data center', 'l'],
    inz: [140.1209, 35.791, 'Inzai', 'data centers', 'r'],
    cos: [139.952, 35.1108],
    kan: [139.9636, 35.2531],
    mot: [139.936, 35.247],
    ari: [139.7996, 35.638],
    got: [139.9448, 35.082],
  },
  l: [
    ['McKay Brothers', '#ff5c8a', ['land', 'cos', 'kan', 'ari', 'toy']],
    ['GT Technologies', '#ff5c8a', ['land', 'cos', 'mot', 'ari', 'toy']],
    ['High Bar (Jump and Virtu)', '#ff5c8a', ['land', 'got', 'mot', 'toy']],
    ['NuVo (DRW)', '#ff5c8a', ['cos', 'mot', 'toy']],
    ['', '#ff5c8a', ['kan', 'inz']],
  ],
  h: [
    [140.0196, 35.4464, 'IMC', 'Chicago, the Philippines and Johor, next to Singapore'],
    [140.0373, 35.4235, 'Ermis', 'New York and Johor'],
    [139.9636, 35.2531, 'McKay Brothers', 'Hong Kong and Singapore'],
    [139.8652, 35.2633, 'Tower Research', 'Seattle, Hong Kong and Singapore'],
    [139.9556, 35.1147, 'Raft', 'Chicago, London and Singapore'],
    [139.9485, 35.1103, 'GT Technologies', 'Johor, London and Indiana, next to Chicago'],
    [139.9369, 34.9631, 'High Bar (Jump and Virtu)', 'Chicago, London and Johor'],
  ],
};
export function tokyo() {
  const phone = innerWidth <= 560,
    W = 620,
    H = 700,
    f = Math.cos(35.38 * RAD),
    sc = 730,
    X = (lo, la) => [W / 2 + (lo - 139.93) * f * sc, H / 2 - (la - 35.375) * sc];
  let o = '';
  if (typeof GEO !== 'undefined') {
    const path = (a, z) => {
      let x = 0,
        y = 0,
        d = '';
      for (let i = 0; i < a.length; i += 2) {
        x += a[i];
        y += a[i + 1];
        d +=
          (i ? 'L' : 'M') +
          X(x / 1000, y / 1000)
            .map((v) => v.toFixed(1))
            .join(' ');
      }
      return d + z;
    };
    o += `<path class="land" d="${GEO.m.tky.l.map((a) => path(a, 'Z')).join('')}"/>`;
  }
  o += `<text x="${X(139.76, 35.415)[0]}" y="${X(139.76, 35.415)[1]}" class="sea" text-anchor="middle">Tokyo Bay</text><text x="${X(140.3, 34.925)[0]}" y="${X(140.3, 34.925)[1]}" class="sea" text-anchor="middle">Pacific Ocean</text>`;
  BAY.l.forEach(([n, col, ids], k) => {
    const off = (k - 1.5) * 3.2,
      q = ids.map((i) => {
        const [x, y] = X(...BAY.p[i]);
        return [(x + (k < 4 ? off : 0)).toFixed(1), y.toFixed(1)];
      }),
      d = 'M' + q.map((v) => v.join(' ')).join('L');
    let us = 0;
    for (let i = 1; i < ids.length; i++) us += (km(BAY.p[ids[i - 1]], BAY.p[ids[i]]) / AIR) * 1000;
    o += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${n ? 2.4 : 1.6}"/>${calm ? '' : `<circle r="4.500" fill="#fff" stroke="${col}" stroke-width="2.500"><animateMotion dur="${Math.round(us * 16)}ms" repeatCount="indefinite" path="${d}"/></circle>`}`;
    q.slice(1, -1).forEach(
      ([x, y]) => (o += `<circle cx="${x}" cy="${y}" r="3.600" fill="#0a1f36" stroke="${col}" stroke-width="2"/>`),
    );
  });
  const spot = {};
  BAY.h.forEach(([lo, la], i) => {
    const [x, y] = X(lo, la);
    const dx = [34, 34, 34, -40, 36, -34, -34][i],
      dy = [-10, 12, -4, 0, -8, 14, 0][i];
    o += `<path d="M${x} ${y}l${dx * 0.7} ${dy * 0.7}" stroke="#ffb877" stroke-width="1.500"/><circle cx="${x}" cy="${y}" r="3" fill="#ffb877"/><circle cx="${x + dx}" cy="${y + dy}" r="${phone ? 16 : 11}" fill="#ffb877"/><text x="${x + dx}" y="${y + dy + (phone ? 7 : 5)}" text-anchor="middle" class="no">${i + 1}</text>`;
  });
  for (const i of ['land', 'toy', 'inz']) {
    const [lo, la, t, d, side] = BAY.p[i],
      [x, y] = X(lo, la),
      dx = side === 'r' ? 17 : -17,
      an = side === 'r' ? 'start' : 'end';
    o += `<rect x="${x - 8}" y="${y - 10}" width="16" height="20" rx="3" class="r"/><path d="M${x - 4} ${y - 4}h5M${x - 4} ${y}h5M${x - 4} ${y + 4}h5" class="r2"/><text x="${x + dx}" y="${y}" text-anchor="${an}"><tspan class="tb">${t}</tspan><tspan x="${x + dx}" dy="${phone ? 24 : 17}" class="ts">${d}</tspan></text>`;
  }
  o += ruler10(sc, H);
  $('tky').innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of Tokyo Bay with four tower lines from the Boso coast toward the exchange data center in Toyosu, and seven shortwave test stations">${o}</svg><ul class="key"><li><i style="background:#ff5c8a"></i>Tower lines: ${BAY.l
      .filter((l) => l[0])
      .map((l) => l[0])
      .join(', ')}</li><li><i class="n"></i>Shortwave test station</li></ul>`;
  $('bayus').textContent = Math.round((km(BAY.p.land, BAY.p.toy) / C) * 1000);
  $('hfst').innerHTML = BAY.h.map(([, , n, t]) => `<li><b>${n}</b></li>`).join('');
}
