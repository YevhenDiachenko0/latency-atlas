// The sources of all links, notes and cities. They are large, so the page loads them after the map.
// Until then `facts()` gives undefined, and the page shows its numbers without their sources.
import type { Facts } from '../types.ts';

let loaded: Facts | undefined;

export const facts = (): Facts | undefined => loaded;

export function setFacts(all: Facts | undefined): void {
  loaded = all;
}
