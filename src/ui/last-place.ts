// Each page keeps its place for this tab of the browser, so that the way back leads to the same route on the map or to the same part of the deck.
const ROUTE = 'atlas-route';
const PART = 'atlas-part';

/** What was kept, or nothing if the browser forbids it. */
function read(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}
function keep(key: string, address: string): void {
  try {
    sessionStorage.setItem(key, address);
  } catch {
    // Then the way back leads to the start of the page.
  }
}

/** The address of the last choice on the map, such as /new-york-to-london/ or /#radio. */
export const lastRoute = (): string => read(ROUTE);
export const keepRoute = (address: string): void => keep(ROUTE, address);

/** The part of the deck that was read last, such as #weather. */
export const lastPart = (): string => read(PART);
export const keepPart = (address: string): void => keep(PART, address);
