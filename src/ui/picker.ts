// The menu over the map: a list of all cities with a search, or a list of routes to try.

import { DATA } from '../data/index.ts';
import { otherNames } from '../data/other-names.ts';
import { city, MEDIA, mainMedium } from '../model/routes.ts';
import { capital, escapeHtml, labelBefore, labeledTime, printedMs, searchText, valueAndUnit } from '../text/format.ts';
import { KIND_WORDS, wayInWords } from '../text/links.ts';
import { routeAddress } from '../text/pages.ts';
import type { City, LinkRoute } from '../types.ts';
import { pickCity, setPair, showPair, unpick } from './choose.ts';
import { $, find, sayLater } from './dom.ts';
import { closest, onClick } from './input/event.ts';
import { hideTip } from './input/tip.ts';
import { chosenRoute, mediumFor } from './medium.ts';
import { S, type State } from './state.ts';
import { TAP } from './status.ts';

/** The menu for the first city, for the second one, or for routes to try. Each has the name of its button. */
type Menu = NonNullable<State['menu']>;
type CityMenu = Exclude<Menu, 'famous'>;
const MENUS: Menu[] = ['from', 'to', 'famous'];

/** What is special about the routes to try. */
const ROUTES_TO_TRY: Partial<Record<string, string>> = {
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
/** The columns of the list. The data has one region for all of Asia and the Pacific, the list splits it. */
const REGIONS = ['Americas', 'Europe', 'Middle East and Africa', 'East Asia', 'South Asia and Pacific'];
const EAST_ASIA = ['tyo', 'osa', 'sel', 'pus', 'pek', 'cgo', 'sha', 'can', 'szx', 'hkg', 'tpe', 'dlc'];
/** The buttons above the list, unless there is room for the fastest routes. */
const USUAL = ['nyc', 'lon', 'chi', 'fra', 'tyo', 'sin', 'hkg', 'ams'];

// ---------- what the menu shows

const colorOf = (r: LinkRoute): string => MEDIA[mainMedium(r)].c;

/** A row of the routes to try, with its remark, or with the way that is left in this weather or by the chosen kind of link. */
function routeRow(pair: string): string {
  const [a, b] = pair.split('-');
  const r = chosenRoute(a, b);
  const isUsual = S.weather === 'clear' && mediumFor(a, b) === 'all';
  const remark = isUsual ? escapeHtml(ROUTES_TO_TRY[pair] ?? '') : capital(wayInWords(r));
  return `<a class="c" href="${routeAddress(a, b, S.weather)}" data-p="${pair}"><span>${escapeHtml(city[a].n)} to ${escapeHtml(city[b].n)}<small>${remark}</small></span><i style="--c:${colorOf(r)}">${labeledTime(r)}</i></a>`;
}

const SIGNS: Partial<Record<string, string>> = { about: '~', under: '&lt;' };
/** A time as short as possible. Milliseconds have no unit here. */
function shortTime(r: LinkRoute): string {
  const sign = SIGNS[labelBefore(r).trim()] ?? '';
  const unit = r.ms < 0.995 ? ' µs' : '';
  const medium = mainMedium(r);
  return `<i style="--c:${MEDIA[medium].c}" data-m="${medium}">${sign}${valueAndUnit(printedMs(r))[0]}${unit}<span class="sr"> ${KIND_WORDS[medium]}</span></i>`;
}

function regionOf(c: City): string {
  if (c.r !== 'Asia and Pacific') return c.r;
  return EAST_ASIA.includes(c.id) ? 'East Asia' : 'South Asia and Pacific';
}

/** All that the search looks through besides the name of the city. */
function searchWords(c: City): string {
  return searchText([otherNames[c.id] ?? '', c.site ?? '', ...c.dc.flat(), ...c.firms].join(' '));
}

/** What the signs before the times mean. */
const KEY = (['mw', 'hf', 'fib'] as const)
  .map((medium) => `<i style="--c:${MEDIA[medium].c}" data-m="${medium}">${capital(KIND_WORDS[medium])}</i>`)
  .join('');

/** The search, a few buttons and the list of all cities. In the mode shock there is only one city, so there are no times. */
function cityList(menu: CityMenu): string {
  const single = S.mode === 'shock';
  const current = menu === 'from' ? S.a : S.b;
  const other = menu === 'from' ? S.b : S.pick || S.a;
  const way = menu === 'from' ? 'to' : 'from';
  const routeWith = (id: string) => (menu === 'from' ? chosenRoute(id, other) : chosenRoute(other, id));

  const row = (c: City): string => {
    const mark = c.id === current ? 'aria-current="true"' : '';
    const time = single || c.id === other ? '' : shortTime(routeWith(c.id));
    return `<button type="button" class="c" data-c="${c.id}" ${mark} data-n="${escapeHtml(searchText(c.n))}" data-s="${escapeHtml(searchWords(c))}"><span>${escapeHtml(c.n)}</span>${time}</button>`;
  };
  const column = (region: string): string => {
    const cities = DATA.cities.filter((c) => regionOf(c) === region).sort((p, q) => p.n.localeCompare(q.n));
    return `<div class="r"><h2>${escapeHtml(region)}</h2>${cities.map(row).join('')}</div>`;
  };
  const usual = (): string =>
    USUAL.filter((id) => single || id !== other)
      .map((id) => `<button type="button" data-u="${id}">${escapeHtml(city[id].n)}</button>`)
      .join('');
  const fastest = (): string => {
    const buttons = DATA.cities
      .filter((c) => c.id !== other)
      .map((c) => ({ c, r: routeWith(c.id) }))
      .sort((p, q) => p.r.ms - q.r.ms)
      .slice(0, 5)
      .map(({ c, r }) => `<button type="button" data-u="${c.id}">${escapeHtml(c.n)} ${shortTime(r)}</button>`);
    return `<span>Fastest ${way} ${escapeHtml(city[other].n)}</span>${buttons.join('')}`;
  };

  const search =
    '<input type="search" id="pq" placeholder="City, country, exchange or company" aria-label="Find a city, country, exchange or company" autocomplete="off" spellcheck="false">';
  const explanation = single
    ? ''
    : `<p class="say">Fastest ${S.medium === 'all' ? 'working route' : 'route with the links you chose'} ${way} ${escapeHtml(city[other].n)}, one way in ms. “~” means about, “&lt;” means under. You can also ${TAP.toLowerCase()} two cities on the map. ${KEY}</p>`;
  const buttons = single || innerWidth < 961 ? usual() : fastest();
  return `${search}${explanation}<p class="usual">${buttons}</p><div class="cols">${REGIONS.map(column).join('')}</div><p class="none" hidden>Nothing found. Try a country, such as Japan.</p>`;
}

// ---------- open, close, choose

/** Puts the menu below its button. It ends above the lower edge of the window. */
function placeMenu(): void {
  if (!S.menu) return;
  const box = $('picker');
  const bar = $(S.menu === 'famous' ? 'mode' : 'ask');
  const top = $('head').offsetTop + bar.offsetTop + bar.offsetHeight + 8;
  box.style.top = `${top}px`;
  box.style.maxHeight = `${Math.max(180, innerHeight - top - 12)}px`;
}

export function openMenu(menu: Menu): void {
  closeMenu(false);
  S.menu = menu;
  hideTip();
  const box = $('picker');
  const routes = menu === 'famous';
  box.className = routes ? 'routes' : '';
  box.setAttribute('aria-label', routes ? 'Routes to try' : 'Choose a city');
  box.innerHTML = routes ? DATA.presets.map(routeRow).join('') : cityList(menu);
  box.hidden = false;
  placeMenu();
  $(menu).setAttribute('aria-expanded', 'true');
  box.scrollTop = 0;
  // On a touch screen the keyboard would cover the list, so it waits for a tap into the search.
  if (routes) box.querySelector<HTMLElement>('.c')?.focus();
  else if (matchMedia('(pointer:fine)').matches) $('pq').focus();
  else box.focus({ preventScroll: true });
}

/** Closes the menu, if one is open. Usually the keyboard goes back to the button that opened it. */
export function closeMenu(back = true): void {
  const { menu } = S;
  if (!menu) return;
  S.menu = null;
  $('picker').hidden = true;
  // The keyboard of a phone may have pushed the page up.
  scrollTo(0, 0);
  $(menu).setAttribute('aria-expanded', 'false');
  if (back) $(menu).focus({ preventScroll: true });
}

/** Takes a city from the list. If it's already at the other end, the two ends change places. */
function choose(id: string): void {
  const { menu } = S;
  closeMenu();
  if (S.mode === 'shock') pickCity(id);
  else if (menu === 'from') setPair(id, id === S.b ? S.a : S.b);
  else if (id !== (S.pick || S.a)) setPair(S.pick || S.a, id);
  else if (S.pick) unpick();
  else setPair(S.b, id);
}

function click(event: MouseEvent): void {
  const usual = closest(event, '[data-u]')?.dataset.u;
  const { p: pair, c: listed } = closest(event, '.c')?.dataset ?? {};
  const id = usual ?? listed;
  if (id) choose(id);
  // With one of these keys the browser opens the page of the route somewhere else.
  else if (pair && !(event.metaKey || event.ctrlKey || event.shiftKey)) {
    event.preventDefault();
    closeMenu();
    showPair(pair);
  }
}

// ---------- search

const sayFound = sayLater('found');

/**
 * How well a city fits the text, both in the form of searchText(): 1 is best, 0 doesn't fit.
 * 1: its name starts with the text. 2: a word of its name does, or one of its other words is the text. 3: another word starts with it.
 */
function rank(button: HTMLElement, text: string): number {
  const name = button.dataset.n ?? '';
  const words = ` ${button.dataset.s ?? ''} `;
  if (name.startsWith(text)) return 1;
  if (` ${name}`.includes(` ${text}`) || words.includes(` ${text} `)) return 2;
  return words.includes(` ${text}`) ? 3 : 0;
}

/** The rows and cities on the screen, the best first. */
function visibleRows(): HTMLElement[] {
  const order = (row: HTMLElement): number => Number(row.style.order) || 1;
  return [...$('picker').querySelectorAll<HTMLElement>('.c')]
    .filter((row) => row.offsetParent)
    .sort((p, q) => order(p) - order(q));
}

function search(event: Event): void {
  if (!(event.target instanceof HTMLInputElement)) return;
  const text = searchText(event.target.value);
  const box = $('picker');
  const rows = [...box.querySelectorAll<HTMLElement>('[data-c]')];
  // If the text starts a name, other cities count only if a word of their name starts with it too.
  const isName = text !== '' && rows.some((row) => rank(row, text) === 1);
  let found = 0;
  for (const row of rows) {
    const fits = !isName || ` ${row.dataset.n}`.includes(` ${text}`);
    const place = fits ? rank(row, text) : 0;
    row.hidden = place === 0;
    row.style.order = String(place);
    row.classList.remove('top');
    if (place) found++;
  }
  box.querySelector('.cols')?.classList.toggle('flat', text !== '');
  box.querySelector('.usual')?.toggleAttribute('hidden', text !== '');
  box.querySelector('.none')?.toggleAttribute('hidden', found > 0);
  const count = found ? `${found} ${found === 1 ? 'city' : 'cities'} found` : 'Nothing found';
  sayFound(text ? count : '');
  // Enter takes this one.
  if (text) visibleRows()[0]?.classList.add('top');
}

// ---------- keys

/** The nearest row in the next column to the left (-1) or right (1). The same height counts less than a near column. */
function rowBeside(row: HTMLElement, rows: HTMLElement[], side: number): HTMLElement | null {
  const here = row.getBoundingClientRect();
  let nearest: HTMLElement | null = null;
  let shortest = Number.POSITIVE_INFINITY;
  for (const other of rows) {
    const { left, top } = other.getBoundingClientRect();
    if ((left - here.left) * side <= 20) continue;
    const distance = Math.abs(left - here.left) * 4 + Math.abs(top - here.top);
    if (distance >= shortest) continue;
    shortest = distance;
    nearest = other;
  }
  return nearest;
}

const UP_DOWN: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };
const SIDE: Partial<Record<string, number>> = { ArrowRight: 1, ArrowLeft: -1 };

function key(event: KeyboardEvent): void {
  const rows = visibleRows();
  const { target } = event;
  if (event.key === 'Enter' && target instanceof HTMLInputElement) {
    event.preventDefault();
    if (target.value.trim()) rows[0]?.click();
    return;
  }
  const focused = document.activeElement;
  // -1 while the keyboard is in the search field.
  const index = focused instanceof HTMLElement ? rows.indexOf(focused) : -1;
  const step = UP_DOWN[event.key];
  if (step) {
    event.preventDefault();
    const next = index + step;
    if (next < 0) find('pq')?.focus();
    else rows[Math.min(next, rows.length - 1)]?.focus();
    return;
  }
  const side = SIDE[event.key];
  const beside = side && index >= 0 ? rowBeside(rows[index], rows, side) : null;
  if (!beside) return;
  event.preventDefault();
  beside.focus();
}

/** The keyboard or a tap has gone somewhere else, so the menu closes. */
function leave(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (!S.menu || !(next instanceof Element)) return;
  if (!$('picker').contains(next) && next.id !== S.menu) closeMenu(false);
}

export function menuInput(): void {
  for (const menu of MENUS) {
    onClick(menu, () => {
      if (S.menu === menu) closeMenu();
      else openMenu(menu);
    });
  }
  const box = $('picker');
  box.addEventListener('click', click);
  box.addEventListener('input', search);
  box.addEventListener('keydown', key);
  box.addEventListener('focusout', leave);
  addEventListener('resize', placeMenu);
  addEventListener('pointerdown', (event) => {
    if (S.menu && !closest(event, '#picker,#from,#to,#famous')) closeMenu(false);
  });
}
