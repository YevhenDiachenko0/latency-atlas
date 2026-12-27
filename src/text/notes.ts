// The sources behind the statements of the deck: what stands behind a statement, and the list at the end of each part.
import type { Facts, LinkFacts, Source } from '../types.ts';
import { escapeHtml } from './format.ts';
import { sourceLink } from './sources.ts';

/** What stands behind a statement. */
export interface Evidence {
  /** Our own words, such as how a number was worked out. */
  remarks: string[];
  sources: Source[];
}
/** Finds the evidence by names of facts or links, separated by spaces: "aurora link:chi-nyc-mw". */
export function evidence(names: string, all: Facts): Evidence {
  const remarks: string[] = [];
  const ids = new Set<number>();
  for (const name of names.split(' ')) {
    if (name.startsWith('link:')) {
      const link: LinkFacts | undefined = all.links[name.slice(5)];
      for (const id of [...(link?.t?.s ?? []), ...(link?.s ?? [])]) ids.add(id);
    } else if (all.fact[name]) {
      const [remark, sources] = all.fact[name];
      if (remark) remarks.push(remark);
      for (const id of sources) ids.add(id);
    }
  }
  return { remarks, sources: [...ids].map((id) => all.src[id]) };
}

/** A number behind a statement, and the names of its evidence. */
export type Note = [number: number, names: string];

/** The list of sources of some notes. With the name of a part, each row gets an address, such as #cost-3. */
export function sourceList(notes: Note[], all: Facts, part = ''): string {
  /** The note in which a source stands first, by its address. */
  const firstNote = new Map<string, number>();
  const rows = notes.map(([number, names]) => {
    const { remarks, sources } = evidence(names, all);
    const links = sources.map(([title, url]) => {
      const earlier = firstNote.get(url);
      if (!earlier) firstNote.set(url, number);
      return earlier ? sourceLink(title, url, `as in note ${earlier}`) : sourceLink(title, url, title);
    });
    const id = part && ` id="${part}-${number}"`;
    return `<li value="${number}"${id}>${links.join('; ') || escapeHtml(remarks[0])}</li>`;
  });
  return `<summary>Sources for this part: ${firstNote.size}</summary><ol>${rows.join('')}</ol>`;
}
