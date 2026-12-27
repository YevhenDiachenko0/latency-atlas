// What the public main page has in addition: its address, facts for search engines and links to the extra pages.
import { escapeHtml } from '../../src/text/format.ts';
import { type CityPair, cityPairs } from './data.ts';
import { type Site, structuredData, TOP_PAGES } from './frame.ts';

/** index.html has this line where the list of the extra pages belongs. */
export const MORE_PAGES = '<!-- more pages -->\n';

/** The list at the end of the main page, so that visitors and search engines find the other pages. */
function morePages(pairs: CityPair[]): string {
  const pages = [...TOP_PAGES, ...pairs.map((pair) => [pair.slug, pair.name])];
  const items = pages.map(([at, name]) => `<li><a href="/${at}/">${name}</a></li>`);
  return `<nav class="band pages" aria-label="More pages"><h2>More pages</h2><ul>${items.join('')}</ul></nav>\n`;
}

/** Turns the main page into its public version. */
export function publicHome(html: string, { address, name }: Site): string {
  const facts = structuredData({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name,
    url: `${address}/`,
  });
  const about = `<link rel="canonical" href="${address}/">
<meta property="og:url" content="${address}/">
<meta property="og:site_name" content="${escapeHtml(name)}">
`;
  const icons = `<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-192.png">
${facts}`;
  return html
    .replace(/<meta name="claude:search"[^>]*>\n/, '')
    .replace('content="preview.jpg"', `content="${address}/preview.jpg"`)
    .replace('<meta property="og:type"', (tag) => about + tag)
    .replace(/<link rel="icon"[^>]*>/, (tag) => `${tag}\n${icons}`)
    .replace(MORE_PAGES, () => morePages(cityPairs()));
}
