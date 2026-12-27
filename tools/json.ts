// Writes JSON with one entry per line, so that a change of one link is a change of one line on GitHub.

/** Lists and objects keep one entry per line down to the given depth. Deeper values stay on the line of their entry. */
export function linePerEntry(value: unknown, depth = 1): string {
  if (depth === 0 || value === null || typeof value !== 'object') return JSON.stringify(value);
  const inside = Array.isArray(value)
    ? value.map((item) => linePerEntry(item, depth - 1))
    : Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}:${linePerEntry(item, depth - 1)}`);
  const [open, close] = Array.isArray(value) ? '[]' : '{}';
  return inside.length ? `${open}\n${inside.join(',\n')}\n${close}` : open + close;
}
