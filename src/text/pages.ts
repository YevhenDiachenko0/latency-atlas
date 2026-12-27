// The addresses of the site: the map, the deck, and a page for each major route, which is the same map opened on that route.
import { majorRoutes } from '../data/places.ts';
import { city } from '../model/routes.ts';
import type { WeatherId } from '../types.ts';
import { searchText } from './format.ts';

/** The offline file carries its pictures and both pages. There a link needs only the part after the #. */
const inOneFile = 'ATLAS' in globalThis;

/** The map. What it shows can follow: `${MAP}#radio`. */
export const MAP = inOneFile ? '' : '/';
/** The deck. A section can follow: `${DECK}#weather`. */
export const DECK = inOneFile ? '' : '/how-it-works/';

/** The name of a route in an address: new-york-to-london. */
export const routeName = (a: string, b: string): string =>
  `${searchText(city[a].n)} to ${searchText(city[b].n)}`.replaceAll(' ', '-');

/** The major routes, such as nyc-lon, by the names of their pages. */
export const ROUTE_PAGES = new Map(
  majorRoutes.map((pair) => {
    const [a, b] = pair.split('-');
    return [routeName(a, b), pair];
  }),
);

/** The page of a route. The way back has the same one. */
function pageOf(a: string, b: string): string {
  if (inOneFile) return MAP;
  const name = [routeName(a, b), routeName(b, a)].find((name) => ROUTE_PAGES.has(name));
  return name ? `/${name}/` : MAP;
}

/** The address that shows a route on the map: /new-york-to-london/, /new-york-to-london/#lon-nyc for the way back, or /#kyi-ams for a route without a page. */
export function routeAddress(a: string, b: string, weather: WeatherId = 'clear'): string {
  const page = pageOf(a, b);
  const route = `${a}-${b}`;
  if (weather === 'clear' && page === `/${routeName(a, b)}/`) return page;
  return `${page}#${route}${weather === 'clear' ? '' : `-${weather}`}`;
}
