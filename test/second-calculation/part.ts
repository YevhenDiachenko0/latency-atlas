// Counts what a part of the second calculation compares, and keeps everything that differs from the page.
import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';

/** So many differences are printed, the largest first. */
const MOST = 8;
/** Below this it's only the rounding of the computer. */
const ROUNDING = 1e-6;

/** '1,584' as a number. */
export const figure = (shown: string): number => Number(shown.replaceAll(',', ''));

const decimals = (shown: string): number => shown.split('.')[1]?.length ?? 0;
const short = (value: number): string => String(Number(value.toPrecision(7)));

export class Part {
  count = 0;
  #largest = 0;
  #where = '';
  #wrong: { gap: number; text: string }[] = [];
  #lost: string[] = [];

  /** Two values may differ by the tolerance. */
  compare(name: string, ours: number, page: number, tolerance: number): void {
    const gap = Math.abs(ours - page);
    this.count++;
    if (gap > this.#largest) {
      this.#largest = gap;
      this.#where = name;
    }
    // Written like this, a value that is no number counts as a difference too.
    if (!(gap <= tolerance)) this.#wrong.push({ gap, text: `${name}: here ${short(ours)}, page ${short(page)}` });
  }

  /** Two values may differ by a share of our value, such as 0.01 for 1%. */
  compareShare(name: string, ours: number, page: number, share: number): void {
    this.compare(name, ours, page, share * Math.abs(ours));
  }

  check(name: string, right: boolean, detail = ''): void {
    this.count++;
    if (!right) this.#wrong.push({ gap: Number.POSITIVE_INFINITY, text: detail ? `${name}: ${detail}` : name });
  }

  /** Passes if the list of exceptions is empty. */
  none(name: string, exceptions: string[]): void {
    const more = exceptions.length > 4 ? ` and ${exceptions.length - 4} more` : '';
    this.check(name, exceptions.length === 0, exceptions.slice(0, 4).join('; ') + more);
  }

  /** The numbers that a sentence of the page prints. A sentence that isn't there any more is a difference too. */
  #find(text: string, pattern: RegExp): { sentence: string; numbers: string[] } | null {
    const match = pattern.exec(text);
    if (!match) {
      this.#lost.push(pattern.source);
      return null;
    }
    const numbers = match.slice(1).map((shown) => shown.replace(/[.,]+$/, ''));
    return { sentence: `“${match[0].slice(0, 90)}”`, numbers };
  }

  /** Each printed number must be ours, rounded to the digits that are printed. */
  digits(text: string, pattern: RegExp, ...ours: number[]): void {
    const found = this.#find(text, pattern);
    for (const [i, shown] of (found?.numbers ?? []).entries()) {
      const half = 0.5 * 10 ** -decimals(shown);
      this.compare(`${found?.sentence}, ${shown}`, ours[i], figure(shown), half * (1 + ROUNDING));
    }
  }

  /** A round number: ours may differ by this share. */
  about(text: string, pattern: RegExp, ours: number, share = 0.05): void {
    const found = this.#find(text, pattern);
    if (!found) return;
    const right = Math.abs(ours / figure(found.numbers[0]) - 1) <= share;
    this.check(found.sentence, right, `here ${short(ours)}`);
  }

  /** A statement in words. The test gets the numbers of the sentence. */
  holds(text: string, pattern: RegExp, test: (...numbers: number[]) => boolean): void {
    const found = this.#find(text, pattern);
    if (found) this.check(found.sentence, test(...found.numbers.map(figure)), 'this is not so');
  }

  /** Prints how much was compared, and fails if anything differs. */
  finish(t: TestContext): void {
    const largest = this.#largest > ROUNDING ? `largest difference ${short(this.#largest)}, ${this.#where}` : '';
    t.diagnostic(`${this.count.toLocaleString('en-US')} values compared${largest && `, ${largest}`}`);
    const wrong = this.#wrong.toSorted((p, q) => q.gap - p.gap);
    const lines = wrong.slice(0, MOST).map(({ text }) => `differs: ${text}`);
    if (wrong.length > MOST) lines.push(`and ${wrong.length - MOST} more`);
    // If only the wording of a sentence changed, its pattern in this folder has to change too.
    for (const pattern of this.#lost) lines.push(`no such sentence on the page any more: ${pattern}`);
    assert.ok(lines.length === 0, `\n${lines.join('\n')}`);
    assert.ok(this.count > 0, 'nothing was compared');
  }
}
