// The address of the page names what the map shows. A major route has a page of its own, such as /new-york-to-london/.
// Everything else stands after the #: nyc-lon is a route, shock-nyc is news from one city, radio is all links. The weather can follow: chi-nyc-rain.
import { city, isWeather } from '../model/routes.ts';
import { MAP, ROUTE_PAGES, routeAddress } from '../text/pages.ts';
import { routeTitle } from '../text/route.ts';
import { $ } from './dom.ts';
import { keepRoute } from './last-place.ts';
import { S } from './state.ts';

/** News starts in this city. The second city must stay a different one. */
export function startNewsIn(id: string): void {
  S.a = id;
  if (S.b === id) S.b = id === 'nyc' ? 'lon' : 'nyc';
}

const inAddress = (): string => location.hash.slice(1);
/** The route of this page. The start page shows New York to London. */
const inPath = (): string => ROUTE_PAGES.get(location.pathname.split('/')[1]) ?? 'nyc-lon';

/** The route that came with the HTML of this page. */
export const ownRoute = inPath();

/** Takes the mode, the cities and the weather from the address. False if it names nothing that the map can show. */
export function readAddress(address = inAddress() || inPath()): boolean {
  const words = address.split('-');
  const last = words.at(-1);
  const weather = isWeather(last) ? last : 'clear';
  const [first, second] = isWeather(last) ? words.slice(0, -1) : words;
  if (first === 'radio') S.mode = 'radio';
  else if (first === 'shock' && city[second]) {
    S.mode = 'shock';
    startNewsIn(second);
  } else if (city[first] && city[second] && first !== second) {
    S.mode = 'trade';
    S.a = first;
    S.b = second;
  } else return false;
  if (S.weather !== weather) S.weatherSince = performance.now();
  S.weather = weather;
  return true;
}

/** The start page names New York to London without any words, so it keeps its short address. */
const isNamed = (): boolean =>
  !inAddress() && S.mode === 'trade' && S.weather === 'clear' && inPath() === `${S.a}-${S.b}`;

function addressNow(): string {
  if (S.mode === 'trade') return routeAddress(S.a, S.b, S.weather);
  const weather = S.weather === 'clear' ? '' : `-${S.weather}`;
  return `${MAP}#${S.mode === 'shock' ? `shock-${S.a}` : 'radio'}${weather}`;
}

/** What the page is called and where it is, as it came. */
const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
const own = { path: location.pathname, title: document.title, address: canonical?.href ?? '' };

/** Names the tab after the route. Safari shares and bookmarks the canonical address and not the one in its address bar, so that one changes too. */
function nameTab(): void {
  const isOwn = !inAddress() && location.pathname === own.path;
  const site = $('brand').querySelector('h1')?.textContent ?? '';
  const title = S.mode === 'trade' ? routeTitle(S.a, S.b, S.weather) : site;
  document.title = isOwn ? own.title : title;
  if (canonical) canonical.href = isOwn ? own.address : new URL(addressNow(), own.address).href;
}

/** Puts the choice into the address. With a step in the history the visitor can go back to the choice before. */
export function writeAddress(newStep: boolean): void {
  // In the offline file the address can name a section of the deck. It stays until the visitor picks something on the map.
  if (!newStep && inAddress() && document.getElementById(inAddress())) return;
  try {
    const { href } = new URL(addressNow(), location.href);
    if (!isNamed() && location.href !== href) {
      if (newStep) history.pushState(null, '', href);
      else history.replaceState(null, '', href);
    }
  } catch {
    // Browsers refuse too many changes in a short time. The map works without the address.
  }
  keepRoute(location.pathname + location.hash);
  nameTab();
}
