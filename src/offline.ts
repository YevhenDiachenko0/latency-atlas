// The offline file holds the map and the deck in one document. This shows the page that the address names, and starts its program when a visitor first opens it.
type Page = 'map' | 'deck';

const deck = document.getElementById('deck');
const started = new Set<Page>();
/** Where the reader left the deck, in pixels. */
let place = 0;

const inAddress = (address: string): HTMLElement | null => document.getElementById(address.slice(1));
const pageOf = (address: string): Page => (deck?.contains(inAddress(address)) ? 'deck' : 'map');

/** Shows a page. False if it's already there. */
function show(page: Page): boolean {
  const { dataset } = document.body;
  if (dataset.page === page && started.has(page)) return false;
  dataset.page = page;
  if (!started.has(page)) {
    started.add(page);
    window.PAGES?.[page]();
  }
  return true;
}

/** When somebody goes back, the browser scrolls before it says so. */
addEventListener('scroll', () => {
  if (document.body.dataset.page === 'deck' && pageOf(location.hash) === 'deck') place = scrollY;
});

/** The page has to be there before the browser goes to an address. It's set here because in a frame without an address of its own a link would lead out of the file. */
document.addEventListener('click', (event) => {
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  const address = link?.getAttribute('href');
  if (!address?.startsWith('#') || event.defaultPrevented) return;
  event.preventDefault();
  show(pageOf(address));
  if (location.hash === address) inAddress(address)?.scrollIntoView();
  else location.hash = address;
});

/** Somebody went back or forward: the deck opens where the reader left it. */
addEventListener('hashchange', () => {
  const page = pageOf(location.hash);
  if (show(page)) scrollTo({ top: page === 'deck' ? place : 0, behavior: 'instant' });
});

show(pageOf(location.hash));
if (deck?.contains(inAddress(location.hash))) inAddress(location.hash)?.scrollIntoView({ behavior: 'instant' });
