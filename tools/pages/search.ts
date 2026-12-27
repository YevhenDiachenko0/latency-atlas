// Files for search engines: the list of all pages with the day of their last real change, and the rules for robots.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** The build keeps this file in the repository, so that a new build doesn't make old pages look new. */
const LOG = path.join(import.meta.dirname, '../../pages/changed.json');

type Change = [hash: string, day: string];

/** One page: its folder, empty for the main page, and everything that counts as its content. */
export interface Content {
  at: string;
  text: string;
}

/** The day of the last change of each page, by its name. The main page is called start. */
export type Changes = Map<string, Change>;
const nameOf = ({ at }: Content): string => at || 'start';

/** Compares each page with the last build. A page with other content gets the day of today. The address of the site doesn't count. */
export function findChanges(pages: Content[], address: string): Changes {
  const log = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8') : '{}';
  const before = JSON.parse(log) as Record<string, Change | undefined>;
  const today = new Date().toISOString().slice(0, 10);
  const changes: Changes = new Map();
  for (const page of pages) {
    const content = page.text.replaceAll(address, '');
    const hash = crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
    const last = before[nameOf(page)];
    changes.set(nameOf(page), last?.[0] === hash ? last : [hash, today]);
  }
  return changes;
}

/** Writes pages/changed.json for the next build, in the format of Biome. */
export function saveChanges(changes: Changes): void {
  const lines = [...changes].map(([name, [hash, day]]) => `  "${name}": ["${hash}", "${day}"]`);
  fs.writeFileSync(LOG, `{\n${lines.join(',\n')}\n}\n`);
}

export function sitemap(pages: Content[], changes: Changes, address: string): string {
  const entries = pages.map((page) => {
    const url = page.at ? `${address}/${page.at}/` : `${address}/`;
    return `<url><loc>${url}</loc><lastmod>${changes.get(nameOf(page))?.[1]}</lastmod></url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;
}

export const robots = (address: string): string => `User-agent: *\nAllow: /\n\nSitemap: ${address}/sitemap.xml\n`;
