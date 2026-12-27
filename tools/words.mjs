// American spelling and month-first dates for our own words. Quotes and names keep the spelling of their owner.
const MON = 'January|February|March|April|May|June|July|August|September|October|November|December';
const RULES = [
  [/\blicence(s?)\b/g, 'license$1'], [/\bcentres?\b/g, m => m.replace('re', 'er')], [/\bfibre(s?)\b/g, 'fiber$1'], [/\b(kilo|milli|centi)?metre(s?)\b/g, '$1meter$2'],
  [/\bcolour/g, 'color'], [/\bgrey\b/g, 'gray'], [/\bneighbour/g, 'neighbor'], [/\bfavour/g, 'favor'], [/\bprogramme(s?)\b/g, 'program$1'], [/\bcatalogue(s?)\b/g, 'catalog$1'], [/\bcheque(s?)\b/g, 'check$1'], [/\btowards\b/g, 'toward'],
  [/\b(cancel|travel|label|signal|model|channel)l(ed|ing|er|ers)\b/g, '$1$2'], [/\b(organ|recogn|optim|summar|standard|real|util|minim|maxim|commercial|digit|central|synchron|author|special|modern|equal|apolog)is(e|es|ed|ing|ation|ations|er|ers)\b/g, '$1iz$2'], [/\banalys(e|ed|es|ing)\b(?! of)/g, 'analyz$1'],
  [/^Fibre(?= [a-z])/g, 'Fiber'], [/([.:] )Fibre(?= [a-z])/g, '$1Fiber'],
  [new RegExp(`\\b(\\d{1,2}) (and|to) (\\d{1,2}) (${MON})(?: (\\d{4}))?\\b`, 'g'), (m, a, w, b, mo, y) => `${mo} ${a} ${w} ${b}${y ? ', ' + y : ''}`],
  [new RegExp(`\\b(\\d{1,2}) (${MON})(?: (\\d{4}))?\\b`, 'g'), (m, d, mo, y) => `${mo} ${d}${y ? ', ' + y : ''}`]
];
RULES.push([/(?<=[\p{L}\d])'(?=\p{L})/gu, '’'], [/(?<=s)'(?=[\s,.)]|$)/g, '’']); // curly apostrophes, as in the rest of the page
export const us = s => typeof s !== 'string' ? s : s.split(/(“[^”]*”|https?:\/\/\S+)/).map((p, i) => i % 2 ? p : RULES.reduce((t, [a, b]) => t.replace(a, b), p)).join('');
