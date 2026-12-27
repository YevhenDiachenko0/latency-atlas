// The cities at both ends of a route: local time, market hours, data centers and trading firms.
import { facts } from '../../data/facts.ts';
import { city } from '../../model/routes.ts';
import { escapeHtml, iconSvg } from '../../text/format.ts';
import { linksByNumber } from '../../text/sources.ts';
import type { City, Hours } from '../../types.ts';

type Session = [days: string, open: string, close: string];
export interface MarketClock {
  /** Weekday and time in the city. Empty if the browser doesn't know the time zone. */
  now: string;
  open: boolean;
  /** The hours in words. */
  says: string;
  /** We know the hours of this market. */
  has: boolean;
}

/** New York is four hours behind UTC in summer and five in winter. */
function newYorkHasSummerTime(): boolean {
  const hourIn = (timeZone: string) =>
    Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hour12: false }).format(new Date())) % 24;
  return (hourIn('UTC') - hourIn('America/New_York') + 24) % 24 === 4;
}

/** Opening and closing time that count today. */
function hoursOf(c: City): Hours | null {
  if (c.dst && newYorkHasSummerTime()) return c.dst;
  if (!c.open || !c.close) return null;
  const today = new Date().toISOString().slice(0, 10);
  return [c.open, c.next && today >= c.next[0] ? c.next[1] : c.close];
}

function sessionsOf(c: City, hours: Hours | null): Session[] {
  if (c.ses) return c.ses;
  if (!hours) return [];
  const days = c.days || 'Mon Tue Wed Thu Fri';
  const [open, close] = hours;
  if (!c.lunch) return [[days, open, close]];
  return [
    [days, open, c.lunch[0]],
    [days, c.lunch[1], close],
  ];
}

function inWords(c: City, hours: Hours | null): string {
  if (c.says) return c.says;
  if (!hours) return '';
  const [open, close] = hours;
  const days = c.days ? 'Sunday to Thursday ' : '';
  return days + (c.lunch ? `${open} to ${c.lunch[0]} and ${c.lunch[1]} to ${close}` : `${open} to ${close}`);
}

/** Is the market open by its usual timetable? Holidays are not known here. */
export function clock(c: City): MarketClock {
  const hours = hoursOf(c);
  const sessions = sessionsOf(c, hours);
  let now = '';
  let open = false;
  try {
    const format = new Intl.DateTimeFormat('en-GB', {
      timeZone: c.tz,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const part = Object.fromEntries(format.formatToParts(new Date()).map(({ type, value }) => [type, value]));
    const time = `${part.hour}:${part.minute}`;
    now = `${part.weekday} ${time}`;
    open = sessions.some(([days, from, to]) => days.includes(part.weekday) && time >= from && time < to);
  } catch {
    // Without data on time zones the hours stand there without the clock.
  }
  return { now, open, says: inWords(c, hours), has: sessions.length > 0 };
}

/** What a reader has to know about the open markets and the firms of these cities. */
export function cityCaveats(cities: City[]): string {
  const notes: string[] = [];
  if (cities.some((c) => clock(c).has)) notes.push('“Open now” and “closed now” ignore holidays.');
  if (cities.some((c) => c.firms.length)) notes.push('A firm with an office here may trade from somewhere else.');
  return notes.join(' ');
}

/** What the card says about one city. */
export function cityBlock(id: string): string {
  const c = city[id];
  const { now, open, says, has } = clock(c);
  const hours = has
    ? `. ${escapeHtml(c.mk ?? '')}: ${open ? '<b>open now</b>' : 'closed now'}. Hours: ${escapeHtml(says)}.`
    : '';
  const exchanges = c.dc.map(
    ([exchange, place]) =>
      `<div class="dc">${iconSvg('rack')}<div><b>${escapeHtml(exchange)}</b><span>${escapeHtml(place)}</span></div></div>`,
  );
  const firms = c.firms.length
    ? `<dl><dt>Some firms with an office here</dt><dd>${c.firms.map(escapeHtml).join(', ')}</dd></dl>`
    : '';
  const sources = (facts()?.city[id] ?? []).map(
    ([what, ids]) => `<p><b>${escapeHtml(what)}</b> ${linksByNumber(ids)}</p>`,
  );
  return [
    `<section class="end"><h4>${escapeHtml(c.n)}</h4>`,
    `<p class="clk">${escapeHtml(now)} local time${hours}${c.more ? ` ${escapeHtml(c.more)}` : ''}</p>`,
    exchanges.length ? '<p class="dt">Exchanges and their data centers</p>' : '',
    ...exchanges,
    firms,
    sources.length
      ? `<details class="csrc"><summary>Sources for ${escapeHtml(c.n)}</summary>${sources.join('')}</details>`
      : '',
    '</section>',
  ].join('');
}
