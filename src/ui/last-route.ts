// The map keeps its address for this tab of the browser, so that the way back from the deck leads to the same route.
const KEY = 'atlas-address';

/** The address of the last choice on the map, such as #chi-nyc-rain. Empty if there is none, or if the browser forbids to keep it. */
export function lastRoute(): string {
  try {
    return sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function keepRoute(address: string): void {
  try {
    sessionStorage.setItem(KEY, address);
  } catch {
    // Then the way back leads to the map as it starts.
  }
}
