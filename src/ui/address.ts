// The address of the page names what the map shows: #nyc-lon is a route, #shock-nyc is news from one city, #radio is all radio links.
// The weather can follow: #chi-nyc-rain.
import { city, isWeather } from '../model/routes.ts';
import { keepRoute } from './last-place.ts';
import { S } from './state.ts';

/** News starts in this city. The second city must stay a different one. */
export function startNewsIn(id: string): void {
  S.a = id;
  if (S.b === id) S.b = id === 'nyc' ? 'lon' : 'nyc';
}

const inAddress = (): string => location.hash.slice(1);

/** Takes the mode, the cities and the weather from the address. False if it names nothing that the map can show. */
export function readAddress(): boolean {
  const words = inAddress().split('-');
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

function addressNow(): string {
  const place = { trade: `${S.a}-${S.b}`, shock: `shock-${S.a}`, radio: 'radio' }[S.mode];
  return `#${place}${S.weather === 'clear' ? '' : `-${S.weather}`}`;
}

/** Puts the choice into the address. With a step in the history the visitor can go back to the choice before. */
export function writeAddress(newStep: boolean): void {
  const address = addressNow();
  keepRoute(address);
  if (location.hash === address) return;
  // In the offline file the address can name a section of the deck. It stays until the visitor picks something on the map.
  if (!newStep && document.getElementById(inAddress())) return;
  try {
    if (newStep) history.pushState(null, '', address);
    else history.replaceState(null, '', address);
  } catch {
    // Browsers refuse too many changes in a short time. The map works without the address.
  }
}
