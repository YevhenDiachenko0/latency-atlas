// The rows of the three lists: the table of times, the radio links, and all links with their sources.

import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import { allLinks, city, MEDIA, mainMedium, route, usedLinks } from '../model/routes.ts';
import type { Link, RadioRow, Timed, WeatherId } from '../types.ts';
import { escapeHtml, formatTime, iconSvg, isApproximate, labelBefore, labeledTime, printedMs } from './format.ts';
import {
  bandwidthScope,
  bitsPerSecond,
  cityName,
  formatBandwidth,
  KIND_WORDS,
  type LinkKind,
  linkEvidence,
  proofLabel,
} from './links.ts';
import { MAP } from './pages.ts';
import { factsOf, linksByName, linksByNumber } from './sources.ts';

/** Words that only screen readers get. */
const hiddenWords = (words: string): string => `<span class="sr">${words}</span>`;

// ---------- the table of times

/** The cities of the table. */
export const GRID_CITIES = [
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

/** A time that fits into a narrow cell: one decimal below 10 ms, then whole numbers. An upper limit is rounded up. */
function shortTime(time: Timed): string {
  const { ms: exact } = time;
  // Rounded from the time that the map prints, so that 7.35 becomes 7.4 here.
  const ms = Number((exact + 1e-7).toFixed(exact < 9.995 ? 2 : 1)) + 1e-7;
  const decimals = ms < 9.95 ? 1 : 0;
  if (!time.lim || isApproximate(time)) return ms.toFixed(decimals);
  const stepsPerMs = 10 ** decimals;
  return `<span aria-hidden="true">&lt;</span>${(Math.ceil(ms * stepsPerMs - 1e-4) / stepsPerMs).toFixed(decimals)}`;
}

function timeCell(from: string, to: string, weather: WeatherId): string {
  if (from === to) return '<td class="no"></td>';
  const fastest = route(from, to, weather);
  const medium = mainMedium(fastest);
  const pair = escapeHtml(`${city[from].n} to ${city[to].n}`);
  // Screen readers get the whole sentence. The number in it stays as it's printed, so that people who speak their commands can say it.
  const before = hiddenWords(`${pair}, ${labelBefore(fastest)}`);
  const address = `${MAP}#${from}-${to}${weather === 'clear' ? '' : `-${weather}`}`;
  return `<td><a href="${address}" class="${fastest.est ? 'est' : ''}" data-p="${from}-${to}" data-m="${medium}" data-say="${pair}, ${labeledTime(fastest)}" style="--c:${MEDIA[medium].c}">${before}${shortTime(fastest)}${hiddenWords(` ms, ${KIND_WORDS[medium]}`)}</a></td>`;
}

/** The table of times for one kind of weather. Each time leads to its route on the map. */
export function gridRows(weather: WeatherId): string {
  const head = GRID_CITIES.map((to) => `<th scope="col"><span>${escapeHtml(city[to].n)}</span></th>`).join('');
  const rows = GRID_CITIES.map((from) => {
    const cells = GRID_CITIES.map((to) => timeCell(from, to, weather)).join('');
    return `<tr><th scope="row" class="name">${escapeHtml(city[from].n)}</th>${cells}</tr>`;
  });
  return `<thead><tr><th class="name">From (rows)<br>To (columns)</th>${head}</tr></thead><tbody>${rows.join('')}</tbody>`;
}

// ---------- the list of radio links

/** A row of the list of radio links: one of our links (r), or one that no route uses. */
export interface RadioListRow extends Omit<RadioRow, 'f' | 'op' | 'st'> {
  st: NonNullable<RadioRow['st']> | 'live';
  op?: string;
  /** Where the sources of a row come from that no route uses. */
  f?: string;
  r?: Link;
  ms?: number;
  /** Works only from a to b. */
  one?: number;
}

/** All radio links: first those that our routes use, then the others. */
export function radioRows(): RadioListRow[] {
  const ours = allLinks.flatMap((link): RadioListRow[] => {
    const k = linkKind(link);
    if (k === 'fib') return [];
    return [{ k, a: link.a, b: link.b, r: link, ms: link.ms, op: link.op, st: 'live', one: link.one }];
  });
  const others = DATA.air.map((row): RadioListRow => ({ ...row, st: row.st ?? 'live' }));
  return [...ours, ...others];
}

export type RadioTab = 'mw' | 'hf' | 'hy' | 'metro' | 'seen' | 'off' | 'none';
export const RADIO_TABS: Record<RadioTab, string> = {
  mw: 'Microwave',
  hf: 'Shortwave',
  hy: 'Radio and cable',
  metro: 'Short links',
  seen: 'Tests and claims',
  off: 'Planned or gone',
  none: 'No radio link found',
};
/** The tab on which a row stands. */
export function radioTab({ k, st }: RadioListRow): RadioTab {
  if (k === 'none') return 'none';
  if (st === 'seen') return 'seen';
  return st === 'live' || st === 'old' ? k : 'off';
}

/** Names without a field of their own come from the two cities. */
export function radioName({ name, a, b }: RadioListRow): string {
  if (name) return name;
  return a && b ? `${city[a].n} to ${city[b].n}` : '';
}

/** The sources of a row as links. */
export function radioSources(row: RadioListRow): string {
  const known = facts();
  if (!known) return '';
  if (row.f) return linksByNumber(known.air[row.f]);
  if (!row.r) return '';
  const link = known.links[row.r.key];
  if (!link) return linksByName(row.r.src);
  return linksByNumber([...new Set([...link.s, ...(link.t?.s ?? [])])].slice(0, 4));
}

/** The time that decides the place in the list. Some rows have it only as text, and rows without a time come last. */
function sortTime({ ms, t = '' }: RadioListRow): number {
  if (ms) return ms;
  const value = Number.parseFloat(/\d+(\.\d+)?/.exec(t)?.[0] ?? '');
  if (!value) return 1000;
  return t.includes('µs') ? value / 1000 : value;
}
/** Sorts the rows in place: the fastest first, times from years ago at the end. */
export const sortRadioRows = (rows: RadioListRow[]): RadioListRow[] =>
  rows.sort((p, q) => Number(p.st === 'old') - Number(q.st === 'old') || sortTime(p) - sortTime(q));

/** What the list holds, in one paragraph. */
export function radioListIntro(): string {
  const rows = radioRows();
  const count = (state: RadioListRow['st']) => rows.filter((row) => row.st === state && row.k !== 'none').length;
  return `In December 2026 we found ${count('live')} radio and laser links in service or announced. For ${count('old')} more we have only an old time.`;
}

const AIR_PICTURE: Record<RadioListRow['k'], string> = {
  mw: iconSvg('tower', MEDIA.mw.c),
  hf: iconSvg('wave', MEDIA.hf.c),
  hy: iconSvg('cable', MEDIA.fib.c),
  metro: iconSvg('tower', MEDIA.mw.c),
  none: iconSvg('web', MEDIA.light.c),
};
/** What to know first about a link: that it's not in service, or where its time comes from. */
function airState({ st, y, lab }: RadioListRow): string {
  if (st === 'planned') return 'Planned.';
  if (st === 'gone') return lab || 'No longer listed.';
  if (st === 'never') return 'Not found in service.';
  if (st === 'old') return `Old time, ${escapeHtml(y)}.`;
  return y ? `${escapeHtml(y)}.` : '';
}
/** One row of the list as HTML. */
export function radioRowHtml(row: RadioListRow): string {
  const { a, b, r, op = '' } = row;
  const name = escapeHtml(radioName(row));
  const kind = row.k === 'none' || row.k === 'metro' ? '' : hiddenWords(`, ${KIND_WORDS[row.k]}`);
  const title = a ? `<div><a href="${MAP}#${a}-${b}">${name}</a>${kind}</div>` : `<b>${name}</b>${kind}`;
  const time = r ? labeledTime(r) : escapeHtml(row.t);
  const state = airState(row);
  const text = [
    state && `<em>${state}</em> `,
    escapeHtml(op.replace(/([^.])$/, '$1.')),
    row.one ? ' One direction only.' : '',
    r?.est ? ' No operator publishes a time, so we calculated it.' : '',
  ].join('');
  return `<li>${AIR_PICTURE[row.k]}${title}<span class="v">${time}</span><p>${text} <span class="from">${radioSources(row)}</span></p></li>`;
}

// ---------- the list of all links

/** hy is part radio, part cable. */
export const linkKind = (link: Link): LinkKind => (link.hy ? 'hy' : link.m);

const tier = (id: string): number => city[id]?.tier || 3;
/** The orders of the list: main cities first, by name, the fastest first, the highest bandwidth first. */
export const LINK_ORDERS = {
  top: (p: Link, q: Link): number => tier(p.a) + tier(p.b) - tier(q.a) - tier(q.b) || p.ms - q.ms,
  name: (p: Link, q: Link): number =>
    cityName(p.a).localeCompare(cityName(q.a)) || cityName(p.b).localeCompare(cityName(q.b)),
  ms: (p: Link, q: Link): number => p.ms - q.ms,
  bw: (p: Link, q: Link): number => bitsPerSecond(q) - bitsPerSecond(p),
};

// This list stands on white, so its pictures are darker than those on the map.
const LINK_PICTURE: Record<LinkKind, string> = {
  mw: iconSvg('tower', '#b3154a'),
  hf: iconSvg('wave', '#8f3c05'),
  fib: iconSvg('cable', '#0a5c93'),
  hy: iconSvg('cable', '#0a5c93'),
};
/** The closed row of a link. What stands inside is written when it's opened. */
export function linkRow(link: Link): string {
  const label = proofLabel(link);
  const name = factsOf(link)?.n || (link.op || MEDIA[link.m].n).split(/[.,;]/)[0];
  const bandwidth = formatBandwidth(link);
  return `<details data-i="${link.i}"><summary>${LINK_PICTURE[linkKind(link)]}<b>${escapeHtml(cityName(link.a))} to ${escapeHtml(cityName(link.b))}${link.hy ? `<small>${KIND_WORDS.hy}</small>` : ''}</b>${link.hy ? '' : hiddenWords(`, ${KIND_WORDS[linkKind(link)]}`)}<span class="ms"><i>${labelBefore(link).trim()}</i> <span>${formatTime(printedMs(link))}</span></span><span class="pf ${label.split(' ')[0].toLowerCase()}">${label}</span><span class="sy">${escapeHtml(name)}</span><span class="bw${bandwidth ? '' : ' no'}">${bandwidth ? `${bandwidth}<small>${bandwidthScope(link)}</small>` : 'not published'}</span></summary></details>`;
}

/** What an open row shows: operator, calculation, sources and other known times. */
export function linkDetails(link: Link): string {
  const onMap = city[link.a] && city[link.b];
  const see = onMap ? `<a class="see" href="${MAP}#${link.a}-${link.b}">Show on map</a>` : '';
  return `<div class="more">${link.op ? `<p>${escapeHtml(link.op)}</p>` : ''}${linkEvidence(link)}${see}</div>`;
}

/** So many rows show at first. */
export const FIRST_LINKS = 10;

/** What the list holds, in one paragraph. */
export function linkListIntro(): string {
  return `The map uses ${usedLinks.length} links between cities. Open one to see its path, sources and other known times. Links that our routes don’t use aren’t here.`;
}
