// What only the public site has: addresses and facts for search engines, the list of its pages, and the way from old addresses to new ones.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { escapeHtml } from '../src/text/format.ts';
import { root } from './bundle.ts';

/** One page of the public site. */
export interface PublicPage {
  /** Its folder: how-it-works, or nothing for the map. */
  at: string;
  html: string;
}

export interface Site {
  /** Public address without a slash at the end, such as https://example.org. */
  address: string;
  name: string;
}

const urlOf = (address: string, at: string): string => (at ? `${address}/${at}/` : `${address}/`);

/** Facts about a page in the format of schema.org. */
function structuredData({ address, name }: Site, at: string, title: string): string {
  const map = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name,
    // Google shows the domain where it doesn't know the name yet.
    alternateName: new URL(address).hostname,
    url: urlOf(address, ''),
  };
  const steps = [
    { name, item: urlOf(address, '') },
    { name: title, item: urlOf(address, at) },
  ];
  const deck = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: steps.map((step, i) => ({ '@type': 'ListItem', position: i + 1, ...step })),
  };
  const data = JSON.stringify(at ? deck : map).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${data}</script>`;
}

/** Turns a page into its public version. */
export function publicPage(site: Site, { at, html }: PublicPage): string {
  const url = urlOf(site.address, at);
  const title = /<title>([^<:]+)/.exec(html)?.[1] ?? site.name;
  const about = `<link rel="canonical" href="${url}">
<meta name="robots" content="max-image-preview:large">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="${escapeHtml(site.name)}">
`;
  const icons = `<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-192.png">
${structuredData(site, at, title)}`;
  return (
    html
      .replace(/<meta name="claude:search"[^>]*>\n/, '')
      .replace('content="preview.jpg"', `content="${site.address}/preview.jpg"`)
      .replace('<meta property="og:type"', (tag) => about + tag)
      // Search engines need the icon as a file.
      .replace(/<link rel="icon"[^>]*>/, () => icons)
  );
}

// ---------- the list of pages

/** The hash of a page and the day on which it last changed. */
type Change = [hash: string, day: string];

/** The published list, which the deployment puts here before the build. Without it every page counts as changed today. */
const PUBLISHED = path.join(root, 'changed.json');

/** The data that the pages show after they have started. The borders and rivers of geo.json say nothing about trading. */
function dataFiles(): string[] {
  const folder = path.join(root, 'src/data');
  const names = fs.readdirSync(folder).filter((name) => name !== 'geo.json');
  return names.sort().map((name) => fs.readFileSync(path.join(folder, name), 'utf8'));
}

/** Finds the day on which each page or its data last changed. The name of a page is its folder, and the map is called start. */
export function findChanges(pages: PublicPage[]): Record<string, Change> {
  const before: Record<string, Change | undefined> = fs.existsSync(PUBLISHED)
    ? JSON.parse(fs.readFileSync(PUBLISHED, 'utf8'))
    : {};
  const data = dataFiles();
  const today = new Date().toISOString().slice(0, 10);
  const changes = pages.map(({ at, html }): [string, Change] => {
    const name = at || 'start';
    const hash = crypto
      .createHash('sha256')
      .update([html, ...data].join('\n'))
      .digest('hex')
      .slice(0, 16);
    const last = before[name];
    return [name, last?.[0] === hash ? last : [hash, today]];
  });
  return Object.fromEntries(changes);
}

export function sitemap(address: string, pages: PublicPage[], changes: Record<string, Change>): string {
  const entries = pages.map(({ at }) => {
    const [, day] = changes[at || 'start'];
    return `<url><loc>${urlOf(address, at)}</loc><lastmod>${day}</lastmod></url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;
}

export const robots = (address: string): string => `User-agent: *\nAllow: /\n\nSitemap: ${address}/sitemap.xml\n`;

// ---------- old addresses

/** On December 27, 2026 the site had these pages for a few hours. Now they lead to the map or to the deck. */
const MOVED: Record<string, string> = {
  'new-york-london': '/#nyc-lon',
  'chicago-new-york': '/#chi-nyc',
  'london-frankfurt': '/#lon-fra',
  'new-york-toronto': '/#nyc-tor',
  'chicago-tokyo': '/#chi-tyo',
  'new-york-tokyo': '/#nyc-tyo',
  'london-tokyo': '/#lon-tyo',
  'chicago-london': '/#chi-lon',
  'singapore-tokyo': '/#sin-tyo',
  'hong-kong-tokyo': '/#hkg-tyo',
  'london-singapore': '/#lon-sin',
  'london-zurich': '/#lon-zrh',
  times: '/how-it-works/#hubs',
  'data-centers': '/',
  'radio-links': '/how-it-works/#air',
  'cable-links': '/how-it-works/#links',
  'high-frequency-trading': '/how-it-works/',
};

/** The file _redirects for Cloudflare. */
export const redirects = (): string =>
  Object.entries(MOVED)
    .flatMap(([from, to]) => [`/${from} ${to} 301`, `/${from}/ ${to} 301`])
    .join('\n')
    .concat('\n');
