// The rows of the three lists: the table of times, the radio links, and all links with their sources.
import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import { city, EDGES, LIVE, MED, route } from '../model/routes.ts';
import type { Link, LinkRoute, Medium, RadioRow, Timed, WeatherId } from '../types.ts';
import { esc, fmt, ico, pre, rough, tm, up } from './format.ts';
import { bits, bwOf, cityName, proof, rate } from './links.ts';
import { cites, FX, srcs } from './sources.ts';

// ---------- the table of times

/** The cities of the table. */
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

/** The medium that carries the message for most of the time. */
function mainMedium({ legs }: LinkRoute): Medium {
  const time = { mw: 0, hf: 0, fib: 0 };
  for (const leg of legs) time[leg.m] += leg.ms;
  return legs.reduce((main, leg) => (time[leg.m] > time[main] ? leg.m : main), legs[0].m);
}

/** A time that fits into a narrow cell: one decimal below 10 ms, then whole numbers. An upper limit is rounded up. */
function shortTime(time: Timed): string {
  const { ms } = time;
  const decimals = ms < 9.95 ? 1 : 0;
  if (!time.lim || rough(time)) return ms.toFixed(decimals);
  const stepsPerMs = 10 ** decimals;
  return `&lt;${(Math.ceil(ms * stepsPerMs - 1e-4) / stepsPerMs).toFixed(decimals)}`;
}

function timeCell(from: string, to: string, weather: WeatherId): string {
  if (from === to) return '<td class="no"></td>';
  const fastest = route(from, to, weather);
  const label = `${city[from].n} to ${city[to].n}, ${tm(fastest)}`;
  return `<td><button type="button" class="${fastest.est ? 'est' : ''}" data-p="${from}-${to}" style="--c:${MED[mainMedium(fastest)].c}" aria-label="${label}">${shortTime(fastest)}</button></td>`;
}

/** The table of times for one kind of weather. */
export function gridRows(weather: WeatherId): string {
  const head = HUB.map((to) => `<th scope="col"><span>${esc(city[to].n)}</span></th>`).join('');
  const rows = HUB.map((from) => {
    const cells = HUB.map((to) => timeCell(from, to, weather)).join('');
    return `<tr><th scope="row" class="name">${esc(city[from].n)}</th>${cells}</tr>`;
  });
  return `<thead><tr><th class="name">From (rows)<br>To (columns)</th>${head}</tr></thead><tbody>${rows.join('')}</tbody>`;
}

// ---------- the list of radio links

/** A row of the list of radio links: one of our links (r), or one that no route uses. */
export interface AirRow extends Omit<RadioRow, 'f' | 'op' | 'st'> {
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
export function airRows(): AirRow[] {
  const ours = EDGES.flatMap((link): AirRow[] => {
    const k = KIND(link);
    if (k === 'fib') return [];
    return [{ k, a: link.a, b: link.b, r: link, ms: link.ms, op: link.op, st: 'live', one: link.one }];
  });
  const others = DATA.air.map((row): AirRow => ({ ...row, st: row.st ?? 'live' }));
  return [...ours, ...others];
}

export type AirTab = 'mw' | 'hf' | 'hy' | 'metro' | 'seen' | 'off' | 'none';
export const AIR_TABS: Record<AirTab, string> = {
  mw: 'Microwave',
  hf: 'Shortwave',
  hy: 'Radio and cable',
  metro: 'Short links',
  seen: 'Tests and claims',
  off: 'Planned or gone',
  none: 'No radio link found',
};
/** The tab on which a row stands. */
export function airKind({ k, st }: AirRow): AirTab {
  if (k === 'none') return 'none';
  if (st === 'seen') return 'seen';
  return st === 'live' || st === 'old' ? k : 'off';
}

/** Names without a field of their own come from the two cities. */
export function airName({ name, a, b }: AirRow): string {
  if (name) return name;
  return a && b ? `${city[a].n} to ${city[b].n}` : '';
}

/** The sources of a row as links. */
export function airFrom(row: AirRow): string {
  const known = facts();
  if (!known) return '';
  if (row.f) return cites(known.air[row.f]);
  if (!row.r) return '';
  const link = known.links[row.r.key];
  if (!link) return srcs(row.r.src);
  return cites([...new Set([...link.s, ...(link.t?.s ?? [])])].slice(0, 4));
}

/** The time that decides the place in the list. Some rows have it only as text, and rows without a time come last. */
function sortTime({ ms, t = '' }: AirRow): number {
  if (ms) return ms;
  const value = Number.parseFloat(/\d+(\.\d+)?/.exec(t)?.[0] ?? '');
  if (!value) return 1000;
  return t.includes('µs') ? value / 1000 : value;
}
/** Sorts the rows in place: the fastest first, times from years ago at the end. */
export const airOrder = (rows: AirRow[]): AirRow[] =>
  rows.sort((p, q) => Number(p.st === 'old') - Number(q.st === 'old') || sortTime(p) - sortTime(q));

const AIR_PICTURE: Record<AirRow['k'], string> = {
  mw: ico('tower', MED.mw.c),
  hf: ico('wave', MED.hf.c),
  hy: ico('cable', MED.fib.c),
  metro: ico('tower', MED.mw.c),
  none: ico('web', MED.light.c),
};
/** What to know first about a link: that it's not in service, or where its time comes from. */
function airState({ st, y, lab }: AirRow): string {
  if (st === 'planned') return 'Planned.';
  if (st === 'gone') return lab || 'No longer listed.';
  if (st === 'never') return 'Not found in service.';
  if (st === 'old') return `Old time, ${esc(y)}.`;
  return y ? `${esc(y)}.` : '';
}
/** One row of the list as HTML. */
export function airRow(row: AirRow): string {
  const { a, b, r, op = '' } = row;
  const name = esc(airName(row));
  const title = a ? `<div><button type="button" data-p="${a}-${b}">${name}</button></div>` : `<b>${name}</b>`;
  const time = r ? tm(r) : esc(row.t);
  const state = airState(row);
  const text = [
    state && `<em>${state}</em> `,
    esc(op.replace(/([^.])$/, '$1.')),
    row.one ? ' One direction only.' : '',
    r?.est ? ' No operator publishes a time, so we calculated it.' : '',
  ].join('');
  return `<li>${AIR_PICTURE[row.k]}${title}<span class="v">${time}</span><p>${text} <span class="from">${airFrom(row)}</span></p></li>`;
}

// ---------- the list of all links

/** hy is part radio, part cable. */
export type LinkKind = Medium | 'hy';
export const KIND = (link: Link): LinkKind => (link.hy ? 'hy' : link.m);

const tier = (id: string): number => city[id]?.tier || 3;
/** The orders of the list: main cities first, by name, the fastest first, the highest bandwidth first. */
export const linkRank = {
  top: (p: Link, q: Link): number => tier(p.a) + tier(p.b) - tier(q.a) - tier(q.b) || p.ms - q.ms,
  name: (p: Link, q: Link): number =>
    cityName(p.a).localeCompare(cityName(q.a)) || cityName(p.b).localeCompare(cityName(q.b)),
  ms: (p: Link, q: Link): number => p.ms - q.ms,
  bw: (p: Link, q: Link): number => bits(q) - bits(p),
};

// This list stands on white, so its pictures are darker than those on the map.
const LINK_PICTURE: Record<LinkKind, string> = {
  mw: ico('tower', '#b3154a'),
  hf: ico('wave', '#8f3c05'),
  fib: ico('cable', '#0a5c93'),
  hy: ico('cable', '#0a5c93'),
};
/** The closed row of a link. What stands inside is written when it's opened. */
export function linkRow(link: Link): string {
  const label = proof(link);
  const name = FX(link)?.n || (link.op || MED[link.m].n).split(/[.,;]/)[0];
  const bandwidth = rate(link);
  return `<details data-i="${link.i}"><summary>${LINK_PICTURE[KIND(link)]}<b>${esc(cityName(link.a))} to ${esc(cityName(link.b))}</b><span class="ms"><i>${pre(link).trim()}</i> <span>${fmt(up(link))}</span></span><span class="pf ${label.split(' ')[0].toLowerCase()}">${label}</span><span class="sy">${esc(name)}</span><span class="bw${bandwidth ? '' : ' no'}">${bandwidth ? `${bandwidth}<small>${bwOf(link)}</small>` : 'not published'}</span></summary></details>`;
}

/** What the list holds, in one paragraph. */
export function linkSay(): string {
  return `The map uses ${LIVE.length} links between cities. Open one to see its path, sources and other known times. Under each bandwidth you see what it’s for, such as one customer or a whole cable. Short links and some radio links aren’t here, because our routes don’t use them.`;
}
