// All data of the page in one place. The files in this folder hold plain facts and no program code.
import type { City, LinkData, Market } from '../types.ts';
import links from './links.json' with { type: 'json' };
import { markets } from './markets.ts';
import { notes } from './notes.ts';
import { ordinaryTimes } from './ordinary.ts';
import { hubs, places, presets } from './places.ts';
import { radioRows } from './radio.ts';
import { sources } from './sources.ts';

const NO_MARKET: Market = { dc: [], firms: [] };
const cities: City[] = places.map((place) => ({ ...place, ...(markets[place.id] ?? NO_MARKET) }));

export const DATA = {
  cities,
  /** Places where cables meet, without a market of their own. */
  nodes: hubs,
  /** The links as research/ gives them. model/routes.ts prepares them for the search of routes. */
  edges: links as LinkData[],
  presets,
  src: sources,
  /** Times on ordinary networks, there and back. */
  net: ordinaryTimes,
  notes,
  /** Radio links that no route uses. */
  air: radioRows,
};
