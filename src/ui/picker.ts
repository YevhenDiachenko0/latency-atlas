import { DATA } from '../data/index.ts';
import { city, MED, route, SCEN } from '../model/routes.ts';
import { esc, ico, num, pre, tm, up } from '../text/format.ts';
import { path } from '../text/links.ts';
import { gridRows, HUB } from '../text/tables.ts';
import { ICO } from './card.ts';
import { $, find } from './dom.ts';
import { pickCity, tip, unpick } from './input.ts';
import { S } from './state.ts';
import { setPair, wx } from './update.ts';

// ---------- choosing a city or a famous route
const FAME = {
  'nyc-lon': 'Shortwave across the Atlantic',
  'chi-nyc': 'Towers between futures and share markets',
  'lax-nyc': 'Cable to Chicago, then towers',
  'nyc-tyo': 'Towers to Chicago, then shortwave',
  'lon-fra': 'Towers across the English Channel',
  'chi-tyo': 'Shortwave for part of the day',
  'lon-sin': 'Europe to Asia, probably part radio',
  'ams-mil': 'Dutch shares are traded near Milan',
  'syd-chi': 'Cable to Seattle, then towers',
  'lon-jnb': 'Cable only',
  'kyi-lon': 'Cable to Frankfurt, then towers',
};
// words people may type instead of the name on the map
export const AKA = {
  nyc: 'USA United States New Jersey Mahwah Carteret Secaucus NY NY4 NY5 HRT',
  chi: 'USA United States Aurora Illinois Globex',
  tor: 'Canada TSX',
  bos: 'USA United States',
  was: 'USA United States Ashburn Virginia DC',
  cmh: 'USA United States Ohio',
  mia: 'USA United States Florida',
  dal: 'USA United States Texas',
  lax: 'USA United States California LA',
  sfo: 'USA United States California',
  sea: 'USA United States Washington state',
  mex: 'Mexico',
  bog: 'Colombia nuam',
  sao: 'Brazil',
  scl: 'Chile',
  bue: 'Argentina',
  mtl: 'Canada',
  lim: 'Peru nuam',
  lon: 'LSE LSEG UK United Kingdom England Britain Slough Basildon LIFFE',
  dub: 'Ireland',
  ams: 'Netherlands Holland',
  par: 'France',
  fra: 'Germany',
  zrh: 'Switzerland',
  mil: 'Italy Milano Bergamo',
  mad: 'Spain MEFF',
  sto: 'Sweden',
  waw: 'Poland Warszawa GPW WSE',
  ist: 'Turkey Türkiye',
  osl: 'Norway',
  cph: 'Denmark',
  hel: 'Finland',
  vie: 'Austria Wien',
  lis: 'Portugal Lisboa',
  kyi: 'Ukraine Kiev Київ',
  cpt: 'South Africa',
  auh: 'UAE Emirates ADX',
  doh: 'Qatar',
  tlv: 'Israel TASE',
  dxb: 'UAE Emirates DFM',
  ruh: 'Saudi Arabia',
  cai: 'Egypt',
  jnb: 'South Africa Joburg JSE',
  los: 'Nigeria',
  nbo: 'Kenya',
  pus: 'South Korea Pusan',
  cgo: 'China CZCE',
  dlc: 'China DCE',
  can: 'China Canton',
  sgn: 'Vietnam Saigon HOSE',
  han: 'Vietnam',
  mnl: 'Philippines',
  akl: 'New Zealand',
  khi: 'Pakistan PSX',
  ala: 'Kazakhstan Almaata KASE',
  bom: 'India Bombay NSE',
  sin: 'Singapore',
  kul: 'Malaysia',
  jkt: 'Indonesia IDX',
  bkk: 'Thailand SET',
  hkg: 'Hongkong',
  szx: 'China SZSE',
  sha: 'China SSE SHFE',
  pek: 'China Peking',
  tpe: 'Taiwan TWSE',
  sel: 'South Korea KRX',
  tyo: 'Japan TSE JPX',
  osa: 'Japan JPX',
  syd: 'Australia',
};
export const plain = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const EAST = ['tyo', 'osa', 'sel', 'pus', 'pek', 'cgo', 'sha', 'can', 'szx', 'hkg', 'tpe', 'dlc'];
const USUAL = ['nyc', 'lon', 'chi', 'fra', 'tyo', 'sin', 'hkg', 'ams'];
const kindOf = (r) => {
  const k = {};
  r.legs.forEach((l) => (k[l.m] = (k[l.m] || 0) + l.ms));
  return Object.entries(k).sort((p, q) => q[1] - p[1])[0][0];
};
export function open(k) {
  shut(false);
  S.menu = k;
  tip(null);
  const el = $('picker'),
    one = S.mode === 'shock',
    other = k === 'from' ? S.b : S.pick || S.a,
    cur = k === 'from' ? S.a : S.b,
    val = (r) =>
      `<i style="--c:${MED[kindOf(r)].c}">${{ about: '~', under: '<' }[pre(r).trim()] || ''}${num(up(r))[0]}${r.ms < 0.995 ? ' µs' : ''}</i>`;
  el.className = k === 'famous' ? 'routes' : '';
  el.setAttribute('aria-label', k === 'famous' ? 'Routes to try' : 'Choose a city');
  if (k === 'famous')
    el.innerHTML = DATA.presets
      .map((p) => {
        const [a, b] = p.split('-');
        return `<button type="button" class="c" data-p="${p}"><span>${esc(city[a].n)} to ${esc(city[b].n)}<small>${wx() === 'clear' ? esc(FAME[p] || '') : path(route(a, b, wx())).replace(/^./, (c) => c.toUpperCase())}</small></span><i style="--c:${MED[kindOf(route(a, b, wx()))].c}">${tm(route(a, b, wx()))}</i></button>`;
      })
      .join('');
  else {
    const reg = {
      Americas: [],
      Europe: [],
      'Middle East and Africa': [],
      'East Asia': [],
      'South Asia and Pacific': [],
    };
    for (const c of DATA.cities)
      reg[c.r === 'Asia and Pacific' ? (EAST.includes(c.id) ? 'East Asia' : 'South Asia and Pacific') : c.r].push(c);
    const row = (c) =>
      `<button type="button" class="c" data-c="${c.id}" ${c.id === cur ? 'aria-current="true"' : ''} data-n="${esc(plain(c.n))}" data-s="${esc(plain([AKA[c.id] || '', c.site || '', ...(c.dc || []).flat(), ...(c.firms || [])].join(' ')))}"><span>${esc(c.n)}</span>${one || c.id === other ? '' : val(k === 'from' ? route(c.id, other, wx()) : route(other, c.id, wx()))}</button>`;
    el.innerHTML = `<input type="search" id="pq" placeholder="City, country, exchange or company" aria-label="Find a city, country, exchange or company" autocomplete="off" spellcheck="false">${one ? '' : `<p class="say">Fastest working route ${k === 'from' ? 'to' : 'from'} ${esc(city[other].n)}, one way in ms. “~” means about, “&lt;” means under.</p>`}<p class="usual">${
      one || innerWidth < 961
        ? USUAL.filter((id) => id !== other)
            .map((id) => `<button type="button" data-u="${id}">${esc(city[id].n)}</button>`)
            .join('')
        : `<span>Fastest ${k === 'from' ? 'to' : 'from'} ${esc(city[other].n)}</span>` +
          DATA.cities
            .filter((c) => c.id !== other)
            .map((c) => [c, k === 'from' ? route(c.id, other, wx()) : route(other, c.id, wx())])
            .sort((p, q) => p[1].ms - q[1].ms)
            .slice(0, 5)
            .map(([c, r]) => `<button type="button" data-u="${c.id}">${esc(c.n)} ${val(r)}</button>`)
            .join('')
    }</p><div class="cols">${Object.entries(reg)
      .map(
        ([r, l]) =>
          `<div class="r"><h2>${esc(r)}</h2>${l
            .slice()
            .sort((p, q) => p.n.localeCompare(q.n))
            .map(row)
            .join('')}</div>`,
      )
      .join('')}</div><p class="none" hidden>Nothing found. Try a country, such as Japan.</p>`;
  }
  el.hidden = false;
  el.style.top =
    $('head').offsetTop +
    (k === 'famous' ? $('mode') : $('ask')).offsetTop +
    (k === 'famous' ? $('mode') : $('ask')).offsetHeight +
    8 +
    'px';
  $(k).setAttribute('aria-expanded', true);
  el.style.maxHeight = Math.max(180, innerHeight - el.getBoundingClientRect().top - 12) + 'px';
  el.scrollTop = 0;
  if (k === 'famous') el.querySelector('.c').focus();
  else if (matchMedia('(pointer:fine)').matches) $('pq').focus();
}
export function shut(back = true) {
  const k = S.menu;
  if (!k) return;
  S.menu = null;
  $('picker').hidden = true;
  $(k).setAttribute('aria-expanded', false);
  if (back) $(k).focus({ preventScroll: true });
}
function choose(k, id) {
  shut();
  if (S.mode === 'shock') return pickCity(id);
  if (k === 'from') return id === S.b ? setPair(id, S.a) : setPair(id, S.b);
  const a = S.pick || S.a;
  if (id !== a) setPair(a, id);
  else if (S.pick) unpick();
  else setPair(S.b, id);
}
export function menu() {
  const el = $('picker'),
    vis = () => [...el.querySelectorAll('.c')].filter((b) => b.offsetParent);
  el.addEventListener('click', (e) => {
    const u = e.target.closest('[data-u]'),
      b = e.target.closest('.c');
    if (u) return choose(S.menu, u.dataset.u);
    if (!b) return;
    if (b.dataset.p) {
      shut();
      setPair(...b.dataset.p.split('-'));
    } else choose(S.menu, b.dataset.c);
  });
  el.addEventListener('input', (e) => {
    // names that start with the text first, then other words that start with it
    const q = plain(e.target.value),
      rank = (b) => {
        const n = b.dataset.n;
        return !q
          ? 1
          : n.startsWith(q)
            ? 1
            : (' ' + n).includes(' ' + q) || (' ' + b.dataset.s + ' ').includes(' ' + q + ' ')
              ? 2
              : (' ' + b.dataset.s).includes(' ' + q)
                ? 3
                : 0;
      };
    let k = 0;
    const l = [...el.querySelectorAll('[data-c]')];
    const named = q && l.some((b) => b.dataset.n.startsWith(q));
    for (const b of l) {
      let v = rank(b);
      if (named && !(' ' + b.dataset.n).includes(' ' + q)) v = 0;
      b.hidden = !v;
      b.style.order = v;
      k += !!v;
      b.classList.remove('top');
    }
    el.querySelector('.cols').classList.toggle('flat', !!q);
    el.querySelector('.usual').hidden = !!q;
    el.querySelector('.none').hidden = k > 0;
    if (q && k) best().classList.add('top');
  });
  const best = () => vis().sort((p, q) => (p.style.order || 1) - (q.style.order || 1))[0];
  el.addEventListener('keydown', (e) => {
    const l = vis().sort((p, q) => (p.style.order || 1) - (q.style.order || 1)),
      f = document.activeElement,
      i = l.indexOf(f),
      d = { ArrowDown: 1, ArrowUp: -1 }[e.key],
      s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Enter' && e.target.id === 'pq') {
      e.preventDefault();
      if (e.target.value.trim()) best()?.click();
    } else if (d) {
      e.preventDefault();
      const j = i + d;
      j < 0 ? find('pq')?.focus() : l[Math.min(j, l.length - 1)]?.focus();
    } else if (s && i >= 0) {
      const b = f.getBoundingClientRect(),
        z = l
          .map((q) => [q, q.getBoundingClientRect()])
          .filter(([, r]) => (r.left - b.left) * s > 20)
          .sort(
            (p, q) =>
              Math.abs(p[1].left - b.left) * 4 +
              Math.abs(p[1].top - b.top) -
              Math.abs(q[1].left - b.left) * 4 -
              Math.abs(q[1].top - b.top),
          )[0];
      if (z) {
        e.preventDefault();
        z[0].focus();
      }
    }
  });
  el.addEventListener('focusout', (e) => {
    if (S.menu && e.relatedTarget && !el.contains(e.relatedTarget) && e.relatedTarget.id !== S.menu) shut(false);
  });
}
export function matrix() {
  $('grid').innerHTML = gridRows(wx());
  $('wxt').innerHTML = Object.keys(SCEN)
    .map(
      (k) =>
        `<button type="button" data-k="${k}" aria-pressed="${k === wx()}" ${S.air ? '' : 'disabled'}>${ico(ICO[k])}${{ clear: 'Clear', rain: 'Rain', storm: 'Solar storm', both: 'Both' }[k]}</button>`,
    )
    .join('');
  const all = [...$('grid').querySelectorAll('td button')],
    cur = $('grid').querySelector(`[data-p="${S.a}-${S.b}"]`) || all[0];
  for (const b of all) b.tabIndex = b === cur ? 0 : -1;
}
export function gridKeys() {
  // one Tab stop for the whole table, arrow keys inside it; the headings of a cell light up and the corner says it in words
  const G = $('grid'),
    at = (b) => b.dataset.p.split('-').map((k) => HUB.indexOf(k)),
    say = (b) => {
      for (const t of G.querySelectorAll('.on')) t.classList.remove('on');
      const c = G.querySelector('thead .name');
      if (!b) {
        c.innerHTML = 'From (rows)<br>To (columns)';
        return;
      }
      const [i, j] = at(b),
        s = b.getAttribute('aria-label'),
        k = s.lastIndexOf(', ');
      G.tBodies[0].rows[i].cells[0].classList.add('on');
      G.tHead.rows[0].cells[j + 1].classList.add('on');
      c.innerHTML = `${s.slice(0, k)}<b>${s.slice(k + 2)}</b>`;
    };
  G.addEventListener('pointerover', (e) => say(e.target.closest('[data-p]')));
  G.addEventListener('pointerleave', () =>
    say(
      G.contains(document.activeElement) && document.activeElement.matches(':focus-visible')
        ? document.activeElement
        : null,
    ),
  );
  G.addEventListener('focusin', (e) => say(e.target.closest('[data-p]')));
  G.addEventListener('focusout', () => say());
  G.addEventListener('keydown', (e) => {
    const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key],
      b = e.target.closest('[data-p]');
    if (!d || !b) return;
    e.preventDefault();
    let [i, j] = at(b);
    i += d[0];
    j += d[1];
    if (i === j) {
      i += d[0];
      j += d[1];
    }
    const n = G.querySelector(`[data-p="${HUB[i]}-${HUB[j]}"]`);
    if (n) {
      b.tabIndex = -1;
      n.tabIndex = 0;
      n.focus();
    }
  });
}
