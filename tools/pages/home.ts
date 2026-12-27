// What the public main page has in addition: its address and facts for search engines.
import { escapeHtml } from '../../src/text/format.ts';
import { type Site, structuredData } from './frame.ts';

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
    .replace(/<link rel="icon"[^>]*>/, (tag) => `${tag}\n${icons}`);
}
