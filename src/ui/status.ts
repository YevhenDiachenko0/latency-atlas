// The short texts around the map: what it shows now, and what a tap does.

import { city } from '../model/routes.ts';
import { areLong, timesInWords } from '../text/answer.ts';
import { joinUnits, labeledTime } from '../text/format.ts';
import { KIND_WORDS } from '../text/links.ts';
import { answerOf } from './card.ts';
import { $ } from './dom.ts';
import { type Handover, live, S, type ShockResult } from './state.ts';

/** The word for a tap on this device. */
export const TAP = matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Click';

/** Writes a text into one of the two buttons for the cities. */
export function nameButton(button: 'from' | 'to', text: string): void {
  const name = $(button).querySelector('.n');
  if (name) name.textContent = text;
}
export function showCity(button: 'from' | 'to', id: string): void {
  nameButton(button, city[id].n);
  const [from, to] = ['from', 'to'].map((button) => $(button).querySelector('.n')?.textContent ?? '');
  $('ask').classList.toggle('long', areLong(from, to));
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

/** Screen readers read out every new text here, so the same words are not written again. */
function say(id: 'time' | 'why', html: string): void {
  if ($(id).innerHTML !== html) $(id).innerHTML = html;
}
/** The main number, the button beside it, and the sentence below. The page comes with those of the first route, because the build writes them. */
export function showStatus(): void {
  const answer = answerOf(live.R);
  if (!answer) return;
  say('time', joinUnits(answer.number));
  $('sources').textContent = answer.button;
  say('why', joinUnits(answer.sentence));
  document.documentElement.classList.remove('waiting');
}

function summary(): string {
  const { R } = live;
  if (R.mode === 'trade') {
    const { light, best, cable, medium, wish, sat } = R;
    const isOne = medium === 'mw' || medium === 'hf';
    const name = isOne ? `fastest route with ${KIND_WORDS[medium]}` : undefined;
    const built = S.actual ? { best: medium === 'fib' ? null : best, cable, name } : {};
    return timesInWords(city[S.a].n, city[S.b].n, { light, ...built, wish, sat });
  }
  if (R.mode === 'shock') {
    const [first] = R.hits;
    return `News from ${city[S.a].n} reaches ${city[first.id].n} first, in ${labeledTime(first.r)}.`;
  }
  const kind = R.mode === null || R.medium === 'all' ? 'all' : KIND_WORDS[R.medium];
  return `Map of ${kind} links between cities. The full list is on the page How it works.`;
}
/** The times on the map for screen readers. */
export function showSummary(): void {
  $('sum').textContent = summary();
}

function satelliteNews(change: Handover, now: number[] | undefined): string {
  if (!change.done) return change.sec < 1 ? '' : `The satellites keep moving: ${change.sec} s later`;
  return change.ids.join() === now?.join()
    ? `${change.s} s later the path still uses the same satellites`
    : `${change.s} s later other satellites give a shorter path`;
}
/** How many cities have the news. */
function citiesReached({ hits }: ShockResult): string {
  const waiting = hits.findIndex(({ r }) => r.ms > S.t);
  return waiting < 0 ? 'News in all cities' : `News in ${waiting} of ${hits.length} cities`;
}
let said = '';
/** Words above the race: the change of satellites between two messages, or how far the news has spread. */
export function showProgress(change: Handover | null): void {
  const { R } = live;
  let text = '';
  if (R.mode === 'shock') text = citiesReached(R);
  else if (change && !S.pick && R.mode === 'trade') text = satelliteNews(change, R.live?.ids);
  if (text === said) return;
  said = text;
  $('later').textContent = text;
  $('later').hidden = !text;
}
