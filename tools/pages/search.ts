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

const readLog = (): Record<string, Change> =>
  fs.existsSync(LOG) ? (JSON.parse(fs.readFileSync(LOG, 'utf8')) as Record<string, Change>) : {};

function writeLog(changes: Map<string, Change>): void {
  const lines = [...changes].map(([name, [hash, day]]) => `  "${name}": ["${hash}", "${day}"]`);
  fs.writeFileSync(LOG, `{\n${lines.join(',\n')}\n}\n`);
}

/** Compares each page with the last build. A page with other content gets the day of today. The address of the site doesn't count. */
function daysOfChange(pages: Content[], address: string): Map<string, Change> {
  const before = readLog();
  const today = new Date().toISOString().slice(0, 10);
  return new Map(
    pages.map(({ at, text }) => {
      const name = at || 'start';
      const hash = crypto.createHash('sha256').update(text.replaceAll(address, '')).digest('hex').slice(0, 16);
      const last = before[name];
      return [name, last?.[0] === hash ? last : [hash, today]];
    }),
  );
}

/** Returns sitemap.xml and writes the days of the last changes into pages/changed.json. */
export function sitemap(pages: Content[], address: string): string {
  const changes = daysOfChange(pages, address);
  writeLog(changes);
  const days = [...changes.values()].map(([, day]) => day);
  const entries = pages.map(
    ({ at }, i) => `<url><loc>${address}/${at && `${at}/`}</loc><lastmod>${days[i]}</lastmod></url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;
}

export const robots = (address: string): string => `User-agent: *\nAllow: /\n\nSitemap: ${address}/sitemap.xml\n`;
