// Loads the sources, which are large, after the deck has started.
import { setFacts } from '../data/facts.ts';
import { loadScript } from '../ui/script.ts';

/** Done when the sources are there, or when they could not load. Then the texts stay without them. */
export const sourcesLoaded: Promise<void> = loadScript('../facts.js', 'FACTS')
  .then(() => setFacts(window.FACTS))
  .catch(() => console.warn('The sources did not load'));
