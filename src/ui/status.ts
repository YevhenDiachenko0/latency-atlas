// The short texts around the map: what it shows now, and what a tap does.

import { city } from '../model/routes.ts';
import { capital, formatTime, labeledTime } from '../text/format.ts';
import { leadInWords, wayInWords } from '../text/links.ts';
import type { LinkRoute, WeatherId } from '../types.ts';
import { weatherEffect } from './card/weather.ts';
import { $, wide } from './dom.ts';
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
  if (S.mode === 'shock') return `${TAP} any city to send the news from there`;
  return `${TAP} two cities to see the route`;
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
function fastestWay(best: LinkRoute, cable: LinkRoute): string {
  if (!best.air) return 'By cable. We know of no working radio link with a shorter published time on this route.';
  return `${capital(wayInWords(best))}. ${capital(leadInWords(best, cable, cable.ms - best.ms))} faster than the best cable.`;
}
/** One line under the weather buttons: what happens now, in words. */
export function showStatus(): void {
  const line = $('why');
  const { R } = live;
  if (R.mode === 'radio') line.textContent = RADIO_LINKS[S.weather];
  if (R.mode === 'shock') {
    const count = R.hits.length;
    const half = R.hits[Math.ceil(count / 2) - 1];
    const last = R.hits[count - 1];
    line.textContent = `Half of the ${count} cities get the news in ${labeledTime(half.r)}. The last is ${city[last.id].n}, after ${labeledTime(last.r)}.`;
  }
  if (R.mode === 'trade') {
    const words: string = weatherEffect(true) || fastestWay(R.best, R.glass);
    line.innerHTML = words.replace(/(\d) (?=[mµn]s\b)/g, '$1&nbsp;');
  }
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
  return 'Map of radio links between cities. The list below the map has all the links we found.';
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
/** Words for the change of satellites between two messages. On narrow screens they take the line under the weather buttons. */
export function showSatelliteNews(change: Handover | null): void {
  const { R } = live;
  const text = change && !S.pick && R.mode === 'trade' ? satelliteNews(change, R.live?.ids) : '';
  if (text === said) return;
  said = text;
  const label = $('later');
  if (wide.matches) {
    label.textContent = text;
    label.hidden = !text;
    return;
  }
  label.hidden = true;
  if (text) $('why').textContent = text;
  else showStatus();
}
