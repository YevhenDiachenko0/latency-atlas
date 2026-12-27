// No private text may leave this folder. private-words.txt holds one word per line and stays on your computer (see .gitignore).
// The build looks through everything it makes, test/private.test.ts through all files of the repository.
// Three places name a person: the credit line at the bottom of the page, "Built by" at the top of the map, and the address of the repository.
import fs from 'node:fs';
import path from 'node:path';

const list = path.join(import.meta.dirname, '..', 'private-words.txt');
const words = fs.existsSync(list) ? fs.readFileSync(list, 'utf8').split('\n') : [];
const PRIVATE = ['/users/', ...words].map((word) => word.trim().toLowerCase()).filter(Boolean);
const AROUND = 60;

/** Returns the private places in a text with a few words around them, or null. */
export function privateText(text: string, more: string[] = []): string[] | null {
  const open = text
    .replace(/base64,[A-Za-z0-9+/=]+/g, 'base64')
    .replace(/<footer id="credit">[\s\S]*?<\/footer>/g, '')
    .replace(/<p class="built">Built by <a [^>]*>[^<]*<\/a><\/p>/g, '')
    .replace(/(?:https:\/\/)?github\.com\/YevhenDiachenko0\/latency-atlas/g, '');
  const small = open.toLowerCase();
  const found = [...PRIVATE, ...more].flatMap((word) => {
    const at = small.indexOf(word);
    return at < 0 ? [] : [open.slice(Math.max(0, at - AROUND), at + word.length + AROUND)];
  });
  return found.length ? found : null;
}
