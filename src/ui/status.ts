// The short texts around the map: what it shows now, and what a tap does.

import { city } from '../model/routes.ts';
import { formatTime, joinUnits, labeledTime } from '../text/format.ts';
import { answerOf } from './card.ts';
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

/** The main number, the button beside it, and the sentence below. */
export function showStatus(): void {
  const answer = answerOf(live.R);
  if (!answer) return;
  $('time').innerHTML = answer.number;
  $('sources').textContent = answer.button;
  $('why').innerHTML = joinUnits(answer.sentence);
}

function summary(): string {
  const { R } = live;
  if (R.mode === 'trade') {
    const times = [`light limit ${formatTime(R.light.ms)}`];
    if (S.actual) times.push(`fastest working route ${labeledTime(R.best)}`, `best cable ${labeledTime(R.glass)}`);
    if (R.wish) times.push(`direct radio link in theory ${formatTime(R.wish.ms)}`);
    if (R.sat) times.push(`simulated satellites ${formatTime(R.sat.ms)}`);
    return `${city[S.a].n} to ${city[S.b].n}: ${times.join(', ')}, one way.`;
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
