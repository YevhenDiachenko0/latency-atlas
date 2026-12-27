// The two pages of the site, the map and the deck, link to each other with these addresses.

/** The offline file carries its pictures and both pages. There a link needs only the part after the #. */
const inOneFile = 'ATLAS' in globalThis;

/** The map, seen from the deck. A route or a weather can follow: `${MAP}#chi-nyc-rain`. */
export const MAP = inOneFile ? '' : '../';
/** The deck, seen from the map. A section can follow: `${DECK}#weather`. */
export const DECK = inOneFile ? '' : 'how-it-works/';
