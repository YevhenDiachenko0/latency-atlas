// American spelling and dates such as December 26, 2026 for our own words. Quotes and addresses keep the spelling of their owner.

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTH = MONTHS.join('|');

/** Each pattern with its replacement. They run in this order. */
const RULES: [pattern: RegExp, replacement: string][] = [
  [/\blicence(s?)\b/g, 'license$1'],
  [/\bcentre(s?)\b/g, 'center$1'],
  [/\bfibre(s?)\b/g, 'fiber$1'],
  // With a capital letter only at the start of a sentence, because elsewhere it's mostly a name.
  [/^Fibre(?= [a-z])/g, 'Fiber'],
  [/([.:] )Fibre(?= [a-z])/g, '$1Fiber'],
  [/\b(kilo|milli|centi)?metre(s?)\b/g, '$1meter$2'],
  [/\bcolour/g, 'color'],
  [/\bgrey\b/g, 'gray'],
  [/\bneighbour/g, 'neighbor'],
  [/\bfavour/g, 'favor'],
  [/\bprogramme(s?)\b/g, 'program$1'],
  [/\bcatalogue(s?)\b/g, 'catalog$1'],
  [/\bcheque(s?)\b/g, 'check$1'],
  [/\btowards\b/g, 'toward'],
  [/\b(cancel|travel|label|signal|model|channel)l(ed|ing|er|ers)\b/g, '$1$2'],
  [
    /\b(organ|recogn|optim|summar|standard|real|util|minim|maxim|commercial|digit|central|synchron|author|special|modern|equal|apolog)is(e|es|ed|ing|ation|ations|er|ers)\b/g,
    '$1iz$2',
  ],
  // The word before "of" is mostly the noun: "analyses of".
  [/\banalys(e|ed|es|ing)\b(?! of)/g, 'analyz$1'],
  // First two days with a year, then two days without one, then the same for one day.
  [new RegExp(`\\b(\\d{1,2}) (and|to) (\\d{1,2}) (${MONTH}) (\\d{4})\\b`, 'g'), '$4 $1 $2 $3, $5'],
  [new RegExp(`\\b(\\d{1,2}) (and|to) (\\d{1,2}) (${MONTH})\\b`, 'g'), '$4 $1 $2 $3'],
  [new RegExp(`\\b(\\d{1,2}) (${MONTH}) (\\d{4})\\b`, 'g'), '$2 $1, $3'],
  [new RegExp(`\\b(\\d{1,2}) (${MONTH})\\b`, 'g'), '$2 $1'],
  // Curly apostrophes, as in the rest of the page.
  [/(?<=[\p{L}\d])'(?=\p{L})/gu, '’'],
  [/(?<=s)'(?=[\s,.)]|$)/g, '’'],
];

/** Quotes and addresses. The brackets make split() keep them in the result, at every second place. */
const QUOTE_OR_ADDRESS = /(“[^”]*”|https?:\/\/\S+)/;

export function american(text: string): string {
  const ours = (part: string) =>
    RULES.reduce((words, [pattern, replacement]) => words.replace(pattern, replacement), part);
  return text
    .split(QUOTE_OR_ADDRESS)
    .map((part, i) => (i % 2 ? part : ours(part)))
    .join('');
}

/** One space between two words, none at the ends. */
export const tidy = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();
