// One way for all tests to say what is wrong, where, and how to repair it.
import { AssertionError } from 'node:assert';

const MOST = 25;

/** Fails if there is any problem. Each problem names its place, and the last line of the message says how to repair it. */
export function expectNone(problems: string[], repair: string): void {
  if (!problems.length) return;
  const more = problems.length > MOST ? [`and ${problems.length - MOST} more`] : [];
  const lines = [...problems.slice(0, MOST), ...more].map((line) => `  ${line}`);
  const message = [`${problems.length} found:`, ...lines, `How to repair it: ${repair}`].join('\n');
  throw new AssertionError({ message, stackStartFn: expectNone });
}
