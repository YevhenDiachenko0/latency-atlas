import { DATA } from './base.ts';
import './sources.ts';
import './places.ts';
import './ordinary.ts';
import './markets.ts';
import './notes.ts';
import './radio.ts';
import links from './links.json' with { type: 'json' };

DATA.edges = links;

export { DATA };
