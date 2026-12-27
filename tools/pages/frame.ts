// The frame that all extra pages share, and the parts that several of them use: tables, notes and the facts about a link.
import { escapeHtml, labeledTime } from '../../src/text/format.ts';
import { linkEvidence, proofLabel } from '../../src/text/links.ts';
import { linksByNumber } from '../../src/text/sources.ts';
import type { Link } from '../../src/types.ts';
import { keepUnits } from '../units.ts';
import { mainPage, sources } from './data.ts';

/** What all pages of one build have in common. */
export interface Site {
  /** Public address without a slash at the end, such as https://example.org. */
  address: string;
  name: string;
  /** Style of the extra pages. */
  style: string;
}

export interface Page {
  /** Folder and address: times is https://example.org/times/. */
  at: string;
  title: string;
  description: string;
  /** Short name for the path that search engines show. */
  crumb: string;
  body: string;
  /** A picture that the page shows as map.jpg. */
  picture?: string;
  /** A table for download, next to the page. */
  csv?: { file: string; text: string };
  /** The page shows icons, so it needs their drawings. */
  icons?: boolean;
  /** Search engines leave the page out. */
  hidden?: boolean;
}

const LICENSE = 'https://github.com/YevhenDiachenko0/latency-atlas/blob/main/LICENSE';

/** The pages in the bar at the top: [address, name]. */
export const TOP_PAGES = [
  ['times', 'Times'],
  ['data-centers', 'Data centers'],
  ['radio-links', 'Radio links'],
  ['cable-links', 'Cable links'],
  ['high-frequency-trading', 'High-frequency trading'],
];

function fromMainPage(part: RegExp): string {
  const found = part.exec(mainPage);
  if (!found) throw new Error(`src/index.html has nothing that fits ${part}`);
  return found[0];
}
const ICONS = fromMainPage(/<svg width="0" height="0"[\s\S]*?<\/svg>/);
const CREDIT = fromMainPage(/<footer id="credit">[\s\S]*?<\/footer>/);

/** HTML as plain text. */
export const plain = (html: string): string =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');

/** Facts about a page for search engines, in the format of schema.org. */
export const structuredData = (data: object): string =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

function breadcrumbs(site: Site, page: Page, url: string): object {
  const steps = [
    { name: site.name, item: `${site.address}/` },
    { name: page.crumb, item: url },
  ];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: steps.map((step, i) => ({ '@type': 'ListItem', position: i + 1, ...step })),
  };
}

function dataset(site: Site, page: Page, url: string, file: string): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: page.title,
    description: page.description,
    url,
    isAccessibleForFree: true,
    license: LICENSE,
    creator: { '@type': 'Organization', name: site.name, url: `${site.address}/` },
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: url + file }],
  };
}

/** The whole HTML of an extra page. */
export function renderPage(site: Site, page: Page): string {
  const url = `${site.address}/${page.at}/`;
  const crumbs = breadcrumbs(site, page, url);
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const bar = TOP_PAGES.map(
    ([at, name]) => `<a href="/${at}/"${at === page.at ? ' aria-current="page"' : ''}>${name}</a>`,
  );
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${description}">
<meta name="theme-color" content="#071d33">
${page.hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="article">
<meta property="og:site_name" content="${escapeHtml(site.name)}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${page.picture ? `${url}map.jpg` : `${site.address}/preview.jpg`}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<style>${site.style}</style>
${structuredData(page.csv ? [crumbs, dataset(site, page, url, page.csv.file)] : crumbs)}
</head>
<body>
<a class="skip" href="#main">Skip to the text</a>
${page.icons ? ICONS : ''}
<nav aria-label="Pages"><a href="/">${escapeHtml(site.name)}</a>${bar.join('')}</nav>
<main id="main">
${keepUnits(page.body)}
</main>
${CREDIT}
</body>
</html>
`;
}

/** A table whose cells carry the name of their column, so that a phone can show them one below the other. */
export function table(head: string[], rows: string[][], className = ''): string {
  const columns = head.map((name) => `<th role="columnheader" scope="col">${name}</th>`);
  const lines = rows.map(([name, ...cells]) => {
    const values = cells.map((cell, i) => `<td role="cell" data-h="${head[i + 1]}">${cell}</td>`);
    return `<tr role="row"><th role="rowheader" scope="row">${name}</th>${values.join('')}</tr>`;
  });
  return `<table role="table" class="${className}"><thead role="rowgroup"><tr role="row">${columns.join('')}</tr></thead><tbody role="rowgroup">${lines.join('')}</tbody></table>`;
}

/** Rows as a CSV file. */
export function csv(rows: string[][]): string {
  const cell = (text: string): string => (/[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
  return `${rows.map((row) => row.map(cell).join(',')).join('\n')}\n`;
}

/** The numbers of all lists, each one once. */
export const once = (...lists: (number[] | undefined)[]): number[] => [...new Set(lists.flatMap((list) => list ?? []))];

/** The remark and the sources behind the name of a note. A name that starts with link: has only sources: for the time, the path, the bandwidth and the other times. */
function noteFor(id: string): { remark: string; from: number[] } {
  if (id.startsWith('link:')) {
    const link = sources.links[id.slice('link:'.length)];
    const otherTimes = link?.c?.map(([, , source]) => source);
    if (link) return { remark: '', from: once(link.t?.s, link.s, link.b?.s, otherTimes) };
  } else if (sources.fact[id]) {
    const [remark, from] = sources.fact[id];
    return { remark: `${escapeHtml(remark)} `, from };
  }
  throw new Error(`No source has the name ${id}`);
}

/** Numbers the notes of one page. */
export function footnotes(): { mark: (text: string) => string; list: () => string } {
  const used: string[] = [];
  const number = (id: string): string => {
    if (!used.includes(id)) used.push(id);
    const n = used.indexOf(id) + 1;
    return `<sup><a href="#n${n}" aria-label="Note ${n}">${n}</a></sup>`;
  };
  return {
    /** Turns {fact-id}, {link:key} and the marks of the main page into numbers. */
    mark: (text) =>
      text
        .replace(/<sup data-f="([^"]+)"><\/sup>/g, (_, ids: string) =>
          ids
            .split(' ')
            .map((id) => `{${id}}`)
            .join(''),
        )
        .replace(/\{([a-z0-9:.-]+)\}/g, (_, id: string) => number(id)),
    /** The notes with their sources, for the end of the page. */
    list: () => {
      if (!used.length) return '';
      const items = used.map((id, i) => {
        const { remark, from } = noteFor(id);
        return `<li id="n${i + 1}">${remark}${linksByNumber(from)}</li>`;
      });
      return `<section><h2>Notes</h2><ol class="notes">${items.join('')}</ol></section>`;
    },
  };
}

/** One link with its time, its text and its sources. */
export function linkArticle(link: Link, heading: string, id = ''): string {
  const label = proofLabel(link);
  const text = link.op ? `<p>${escapeHtml(link.op.replace(/([^.])$/, '$1.'))}</p>` : '';
  return `<article${id && ` id="${id}"`} class="link"><h3>${heading}</h3><p class="v"><b>${labeledTime(link)}</b> one way <span class="pf ${label.split(' ')[0].toLowerCase()}">${label}</span></p>${text}${linkEvidence(link, false)}</article>`;
}
