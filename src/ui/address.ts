// The address of the page names what the map shows: #nyc-lon is a route, #shock-nyc is news from one city, #radio is all radio links.
import { city } from '../model/routes.ts';
import { S } from './state.ts';

/** News starts in this city. The second city must stay a different one. */
export function startNewsIn(id: string): void {
  S.a = id;
  if (S.b === id) S.b = id === 'nyc' ? 'lon' : 'nyc';
}

const inAddress = (): string => location.hash.slice(1);

/** Takes the mode and the cities from the address. False if it names nothing that the map can show. */
export function readAddress(): boolean {
  const name = inAddress();
  const [first, second] = name.split('-');
  if (name === 'radio') {
    S.mode = 'radio';
    return true;
  }
  if (first === 'shock' && city[second]) {
    S.mode = 'shock';
    startNewsIn(second);
    return true;
  }
  if (city[first] && city[second] && first !== second) {
    S.mode = 'trade';
    S.a = first;
    S.b = second;
    return true;
  }
  return false;
}

function addressNow(): string {
  if (S.mode === 'radio') return '#radio';
  return S.mode === 'shock' ? `#shock-${S.a}` : `#${S.a}-${S.b}`;
}

/** Puts the choice into the address. With a step in the history the visitor can go back to the choice before. */
export function writeAddress(newStep: boolean): void {
  const address = addressNow();
  if (location.hash === address) return;
  // An address that names a section stays until the reader picks other cities.
  if (!newStep && document.getElementById(inAddress())) return;
  try {
    if (newStep) history.pushState(null, '', address);
    else history.replaceState(null, '', address);
  } catch {
    // Browsers refuse too many changes in a short time. The map works without the address.
  }
}
