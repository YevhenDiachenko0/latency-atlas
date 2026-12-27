// The short texts around the map: what it shows now, and what a tap does.

import { city } from '../model/routes.ts';
import { escapeHtml, formatTime, labeledTime } from '../text/format.ts';
import { mediaInWords } from '../text/links.ts';
import type { LinkRoute, WeatherId } from '../types.ts';
import { colorMedia } from './card/parts.ts';
import { weatherEffect } from './card/weather.ts';
import { $ } from './dom.ts';
import { type Handover, live, S } from './state.ts';

/** The word for a tap on this device. */
export const TAP = matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Click';

/** Writes a text into one of the two buttons for the cities. */
export function nameButton(button: 'from' | 'to', text: string): void {
  const name = $(button).querySelector('.n');
  if (name) name.textContent = text;
}
export function showCity(button: 'from' | 'to', id: string): void {
  nameButton(button, city[id].n);
  const letters = `${$('from').textContent}${$('to').textContent}`.length;
  $('ask').classList.toggle('long', letters > 26);
}

function hint(): string {
  if (S.pick) return `From ${city[S.pick].n}. Now ${TAP.toLowerCase()} the other city.`;
  return S.mode === 'shock' ? `${TAP} any city to send the news from there` : '';
}
/** Says what a tap on the map does next. */
export function showHint(): void {
  const picking = S.pick !== null;
  $('hint').classList.toggle('on', picking);
  document.body.classList.toggle('picking', picking);
  $('hint').textContent = hint();
}

const RADIO_LINKS: Record<WeatherId, string> = {
  clear: 'Operators sell or announced every link shown here.',
  rain: 'Heavy rain blocks the towers. Shortwave and cable still work.',
  storm: 'A solar storm blocks shortwave. Towers and cable still work.',
  both: 'Rain blocks the towers and the storm blocks shortwave. Only cable still works.',
};
/** The time and what carries the message, for the line under the two cities. */
function answer(best: LinkRoute): string {
  const words = mediaInWords(best);
  const carrier = words.includes('part ') ? `, ${words}` : ` by ${colorMedia(words)}`;
  return `<strong>${labeledTime(best)}</strong> one way${carrier}`;
}
/** The line under the cities: the main number, and what the weather does. */
export function showStatus(): void {
  const { R } = live;
  let words = '';
  if (R.mode === 'radio') words = RADIO_LINKS[S.weather];
  if (R.mode === 'shock') {
    const last = R.hits[R.hits.length - 1];
    words = `<strong>${labeledTime(last.r)}</strong> until the last of ${R.hits.length} cities, ${escapeHtml(city[last.id].n)}`;
  }
  if (R.mode === 'trade') {
    const effect = weatherEffect(true);
    words = `${answer(R.best)}${effect ? `<span>${effect}</span>` : ''}`;
  }
  $('why').innerHTML = words.replace(/(\d) (?=[mµn]s\b)/g, '$1&nbsp;');
}

function summary(): string {
  const { R } = live;
  if (R.mode === 'trade') {
    return `${city[S.a].n} to ${city[S.b].n}: light limit ${formatTime(R.light.ms)}, fastest working route ${labeledTime(R.best)}, best cable ${labeledTime(R.glass)}, one way.`;
  }
  if (R.mode === 'shock') {
    const [first] = R.hits;
    return `News from ${city[S.a].n} reaches ${city[first.id].n} first, in ${labeledTime(first.r)}.`;
  }
  return 'Map of radio links between cities. The full list is on the page How it works.';
}
/** The same for screen readers, which can't see the map. */
export function showSummary(): void {
  $('sum').textContent = summary();
}

function satelliteNews(change: Handover, now: number[] | undefined): string {
  if (!change.done) return `The satellites keep moving: ${change.sec} s later`;
  return change.ids.join() === now?.join()
    ? `${change.s} s later the path still uses the same satellites`
    : `${change.s} s later other satellites give a shorter path`;
}
let said = '';
/** Words above the race for the change of satellites between two messages. */
export function showSatelliteNews(change: Handover | null): void {
  const { R } = live;
  const text = change && !S.pick && R.mode === 'trade' ? satelliteNews(change, R.live?.ids) : '';
  if (text === said) return;
  said = text;
  $('later').textContent = text;
  $('later').hidden = !text;
}
