// The bar with the topics of the deck. It shows the current one, and on phones it steps aside while the reader scrolls down.
import { MAP } from '../text/pages.ts';
import { $ } from '../ui/dom.ts';
import { keepPart, lastRoute } from '../ui/last-place.ts';

/** The way back leads to the route that the visitor saw last. In the offline file the map still shows it. */
function wayBack(): void {
  if (MAP) $('tomap', HTMLAnchorElement).href = lastRoute() || MAP;
}

function markCurrent(bar: HTMLElement): void {
  const links = [...bar.querySelectorAll<HTMLAnchorElement>('a:not(#tomap)')];
  const parts = links.map((link) => $(link.hash.slice(1)));

  const showCurrent = () => {
    const line = innerHeight * 0.35;
    const current = parts.findLastIndex((part) => part.getBoundingClientRect().top <= line);
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const link = links[Math.max(0, current)];
    keepPart(link.hash);
    if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft = link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
  };
  // Only the line at 35% of the window counts, so it runs when a part crosses that line.
  const observer = new IntersectionObserver(showCurrent, { rootMargin: '-35% 0px -64% 0px' });
  for (const part of parts) observer.observe(part);
  showCurrent();
}

/** A few pixels up or down don't count as scrolling. */
const STILL = 8;
function stepAside(bar: HTMLElement): void {
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    if (Math.abs(y - lastY) <= STILL) return;
    bar.classList.toggle('away', y > lastY && y > bar.offsetHeight);
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  bar.addEventListener('focusin', () => bar.classList.remove('away'));
}

export function startContents(): void {
  const bar = $('toc');
  wayBack();
  markCurrent(bar);
  stepAside(bar);
}
