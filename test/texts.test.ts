// Checks every text that a visitor can read: its figures agree with the data, and its language is plain.
import test, { type TestContext } from 'node:test';
import { AIR, angleBetween, GLASS, greatCircle, kmBetween, LIGHT } from '../src/model/geometry.ts';
import { allLinks, pointOf, route } from '../src/model/routes.ts';
import { satelliteStats } from '../src/model/satellites.ts';
import type { Point, SatelliteStats } from '../src/types.ts';
import { expectNone } from '../tools/expect.ts';
import { oneLine, pageTexts, paragraphs, programs } from '../tools/texts.ts';

const texts = pageTexts();
const passages = texts.flatMap(({ where, html }) => paragraphs(html).map((text) => ({ where, text })));

// ---------- figures

function known<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`The data have no ${what}. Did its name change?`);
  return value;
}
function linkTime(key: string): number {
  const link = allLinks.find((one) => one.key === key);
  return known(link, `link ${key}`).ms;
}
const satellites = (a: string, b: string): SatelliteStats =>
  known(satelliteStats(a, b), `satellite times for ${a}-${b}`);
const distance = (a: string, b: string): number => kmBetween(pointOf(a), pointOf(b));

/** The highest latitude on the shortest path between two cities. */
function northernmost(a: string, b: string): number {
  const steps = Math.ceil(angleBetween(pointOf(a), pointOf(b)) * 1000);
  return Math.max(...greatCircle(pointOf(a), pointOf(b), steps).map(([, latitude]) => latitude));
}

/** A data center on the small maps. The numbers stand in the program that draws the map: latitude, longitude, name. */
function dataCenter(name: string): Point {
  const place = new RegExp(`([45]\\d\\.\\d+)[^\\d-]+(-\\d+\\.\\d+)[^\\d]{1,40}['"]${name}['"]`);
  const found = programs().map(({ code }) => place.exec(code));
  const [, latitude, longitude] = known(
    found.find((match) => match !== null),
    `place for the data center in ${name}`,
  );
  return [Number(longitude), Number(latitude)];
}

/** Speed in hollow-core fiber in km per ms, as the text gives it. */
const HOLLOW = 298.9;
/** The time that the study of 2019 gives for satellites from New York to London. */
const STUDY_2019 = 21.5;
/** Two satellites that add 2 ms each. */
const EXTRA_DELAY = 4;

/** Words of a text, the figure that they give, the figure that the data give, and how far the two may be apart because words are rounded. */
type Figure = [words: string, says: number, is: number, within: number];

/** The figures in the texts that depend on the data. */
function figures(): Figure[] {
  const cable = linkTime('chi-nyc-fib');
  const towers = linkTime('chi-nyc-mw');
  const atlanticCable = linkTime('nyc-lon-fib');
  const atlantic = distance('nyc', 'lon');
  return [
    // the lesson
    ['radio towers, just under 4 ms', 4, towers, 0.01],
    ['fiber-optic cable, 7.35 ms', 7.35, cable, 0.006],
    ['because light needs about 3.97 ms for the shortest path', 3.97, distance('chi', 'nyc') / LIGHT, 0.005],
    ['A firm with only the cable is more than 3 ms late', 3.34, cable - towers, 0.34],
    // speed
    ['about 5,550 km', 5550, atlantic, 40],
    ['Microwave towers 18.5 ms', 18.5, atlantic / AIR, 0.05],
    ['Hollow-core fiber 18.6 ms', 18.6, atlantic / HOLLOW, 0.05],
    ['Laser satellites (simulated) 20.9 ms', 20.9, satellites('nyc', 'lon').ms, 0.05],
    ['Glass fiber 27.2 ms', 27.2, atlantic / GLASS, 0.05],
    ['204.2 km per millisecond', 204.2, GLASS, 0.05],
    ['promises under 25 ms for this trip', 25, linkTime('nyc-lon-hf'), 0.001],
    // short links
    ['within 56 km of each other', 56, kmBetween(dataCenter('Mahwah'), dataCenter('Carteret')), 1],
    ['Light needs about 145 µs', 145, (kmBetween(dataCenter('Slough'), dataCenter('Docklands')) / LIGHT) * 1000, 1],
    // satellites
    ['London to Johannesburg takes 45.6 ms instead of 34.2', 45.6, satellites('lon', 'jnb').grid, 0.05],
    ['London to Johannesburg takes 45.6 ms instead of 34.2', 34.2, satellites('lon', 'jnb').ms, 0.05],
    ['the trip would take 24.9 ms', 24.9, satellites('nyc', 'lon').ms + EXTRA_DELAY, 0.05],
    ['about 21.5 ms one way, roughly 8 ms less than by the best cable', 8, atlanticCable - STUDY_2019, 0.3],
    // method
    ['58.95 ms” for New York to London is there and back', 58.95, atlanticCable * 2, 0.06],
    ['One way is under 29.5 ms', 29.5, atlanticCable, 0.03],
    // notes and cards
    ['climbs to 63° north', 63, northernmost('chi', 'tyo'), 0.5],
    ['the one from New York to London only to 54°', 54, northernmost('nyc', 'lon'), 0.5],
    ['a direct New York to Tokyo radio link at under 53 ms', 53, linkTime('nyc-tyo-hf'), 0.001],
    ['Raft Technologies promises under 29 ms', 29, route('lon', 'nyc', 'clear').ms, 0.001],
  ];
}
const lines = texts.map(({ where, html }) => ({ where, text: oneLine(html) }));
const placeOf = (words: string): string | undefined => lines.find(({ text }) => text.includes(words))?.where;

test('the sentences whose figures are checked still stand in the texts', () => {
  const lost = figures()
    .filter(([words]) => !placeOf(words))
    .map(([words]) => `“${words}”`);
  expectNone(
    lost,
    'If the sentence has changed, write its new words into figures() in test/texts.test.ts. If it is gone, take it out there.',
  );
});

test('the figures in the texts agree with the data', () => {
  const wrong = figures().flatMap(([words, says, is, within]) =>
    Math.abs(says - is) <= within
      ? []
      : [`${placeOf(words)}: the text says ${says}, the data say ${is.toFixed(3)}: “${words}”`],
  );
  expectNone(
    wrong,
    'If the data are right, correct the sentence, and the same words and figure in figures() in test/texts.test.ts.',
  );
});

// ---------- plain language

interface Rule {
  name: string;
  pattern: RegExp;
  repair: string;
}

const RULES: Rule[] = [
  {
    name: 'no inflated words, such as crucial or seamless',
    pattern:
      /\b(crucial|pivotal|vital|robust|seamless(?:ly)?|powerful|cutting-edge|groundbreaking|renowned|vibrant|intricate|intricacies|meticulous(?:ly)?|sophisticated|comprehensive|unprecedented|remarkabl[ey]|game-changer|ever-evolving|landscape|realm|tapestry|testament|(?<!(?:private|carrier’s|company’s) )backbone|heartbeat|lifeline|massive|stunning|incredibl[ey]|significant(?:ly)?|substantial(?:ly)?|dramatic(?:ally)?)\b/gi,
    repair: 'Leave the word out, or say what it means with a number.',
  },
  {
    name: 'no verbs in costume, such as leverage or showcase',
    pattern:
      /\b(delv\w+|leverag\w+|utili[sz]\w+|harness\w*|unlock\w*|elevat(?:e|es|ing)\b|foster\w*|garner\w*|bolster\w*|showcas\w+|underscor\w+|highlight(?:s|ed|ing)?|emphasi[sz]\w+|navigat\w+|craft(?:s|ed|ing)|boast\w*|streamlin\w+|facilitat\w+|ensur\w+|enhanc\w+|encompass\w*|aligns? with|resonat\w+|serves? as|stands? as|acts? as)\b/gi,
    repair: 'Take the plain verb: use, show, help, make sure, is.',
  },
  {
    name: 'no glue words, such as moreover or therefore',
    pattern:
      /\b(additionally|moreover|furthermore|notably|importantly|consequently|ultimately|overall|essentially|in essence|in other words|simply put|in fact|of course|indeed|that said|as mentioned|therefore|thus|hence)\b/gi,
    repair: 'Leave the word out, or take “so”, “but” or “and”.',
  },
  {
    name: 'no warm-up, such as “worth noting” or “in order to”',
    pattern:
      /(worth noting|important to (?:note|remember)|keep in mind|\bnote that\b|remember that|when it comes to|in order to|the fact that|what this means|here’s how|this is where|at the end of the day|take a look|let’s look|let’s dive|as you can see|it turns out)/gi,
    repair: 'Start with the thing itself.',
  },
  {
    name: 'no question that the next words answer',
    pattern: /(?:^|[.!] )(?:The (?:result|catch|answer|reason|point|upshot)\?|So what\?|Why\?|How\?|But why\?)/g,
    repair: 'Give only the answer.',
  },
  {
    name: 'no tail such as “, making it faster”',
    pattern:
      /, (?:making|allowing|enabling|ensuring|highlighting|creating|giving|providing|resulting|leading|reflecting|showing|meaning)\b/gi,
    repair: 'Write a new sentence with a verb of its own.',
  },
  {
    name: 'no summary at the end of a part',
    pattern:
      /(?:^|[.] )(?:In (?:summary|conclusion|short|the end)|To sum up|All in all|Taken together|The bottom line|The takeaway)\b/g,
    repair: 'Take the sentence out. The reader has just read it.',
  },
  {
    name: 'no leftovers from a draft or from a program',
    pattern:
      /\b(TODO|TBD|lorem|placeholder|as an AI|I hope this|feel free|don’t hesitate|you’re absolutely|happy to help|insert [a-z]+ here|undefined|NaN|\[object)\b/g,
    repair: 'Finish the sentence, or take it out.',
  },
  {
    name: 'no dash as punctuation and no semicolon',
    pattern: /[a-z] [–—] [a-z]|[a-z]—[a-z]|[a-z”)]; [a-z]/g,
    repair: 'Write two sentences, or take a comma.',
  },
  {
    name: 'no exclamation mark and no emoji',
    pattern: /[a-z]!(?=\s|$)|[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu,
    repair: 'End the sentence with a period, and draw a sign with an icon of the page.',
  },
  {
    name: 'no date that depends on today, such as recently or last year',
    pattern:
      /\b(recently|nowadays|these days|last (?:year|month|week)|next (?:year|month|week)|this (?:year|month|week)|currently|at the moment|soon)\b/gi,
    repair: 'Give the year or the month.',
  },
  {
    name: 'American spelling',
    pattern:
      /\b(\w*(?:colour|favour|behaviour|neighbour|labour|honour|flavour)\w*|\w*metres?|fibres?|centres?|centred|grey|licen[c]es?|defence|catalogue|programmes?|analys(?:e|ed|es|ing)|travell(?:ed|er|ers|ing)|cancell(?:ed|ing)|label+l(?:ed|ing)|modell(?:ed|ing)|signall(?:ed|ing)|(?:organ|real|recogn|minim|maxim|optim|summar|general|normal|standard|synchron|equal|special|character|critic|apolog)is(?:e|ed|es|ing|ation)|whilst|amongst|towards|learnt|tyres?|cheque|sceptical|aluminium)\b/g,
    repair: 'Write color, meter, fiber, center, gray, license, analyze, traveled, organize and toward.',
  },
];

const AROUND = 60;
/** All places that match, each with its file and the words around it. */
const findAll = (pattern: RegExp): string[] =>
  passages.flatMap(({ where, text }) =>
    [...text.matchAll(pattern)].map((match) => {
      const start = Math.max(0, match.index - AROUND);
      const end = match.index + match[0].length + AROUND;
      return `${where}: “${match[0].trim()}” in “${start ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}”`;
    }),
  );

for (const { name, pattern, repair } of RULES) test(name, () => expectNone(findAll(pattern), repair));

// ---------- places that a person has to look at

// Sometimes these are right, so they never fail. LOOK=1 lists them all.
function show(context: TestContext, places: string[]): void {
  if (process.env.LOOK) for (const place of places) context.diagnostic(place);
  else if (places.length)
    context.diagnostic(`${places.length} places. To see them: LOOK=1 node --test test/texts.test.ts`);
}

test('to look at: words that add nothing, such as very or really', (context) => {
  show(
    context,
    findAll(
      /\b(really|truly|actually|very|quite|rather|simply|incredibly|highly|extremely|literally|absolutely|completely|totally)\b/gi,
    ),
  );
});

test('to look at: vague words, such as various or a number of', (context) => {
  show(
    context,
    findAll(
      /\b(various|numerous|a number of|a range of|a variety of|experts (?:say|argue)|studies show|many argue|associated with|in connection with|plays? a(?:n [a-z]+)? role|certain [a-z]+s\b|some kind of|and so on|and more\b|etc)\b/gi,
    ),
  );
});

test('to look at: “not X, but Y” when nobody said X', (context) => {
  show(
    context,
    findAll(
      /\b(not (?:just|only|merely)\b|isn’t (?:just|only)|, not [a-z]+[^,.]{0,40}\.$|it’s not [^.]{3,60}, it’s|less about|more than just)/gi,
    ),
  );
});

const sentences = passages.map(({ where, text }) => ({
  where,
  parts: text.split(/(?<=[.!?”])\s+(?=[A-Z“‘0-9#])/),
}));
const wordsIn = (sentence: string): number => sentence.split(/\s+/).length;

/** Every group of three sentences that follow each other. */
const threes = sentences.flatMap(({ where, parts }) =>
  parts.slice(2).map((_, i) => ({ where, three: parts.slice(i, i + 3) })),
);

test('to look at: three very short sentences in a row', (context) => {
  const isShort = (sentence: string): boolean => wordsIn(sentence) <= 5 && /[.?]$/.test(sentence);
  show(
    context,
    threes.filter(({ three }) => three.every(isShort)).map(({ where, three }) => `${where}: “${three.join(' ')}”`),
  );
});

test('to look at: three sentences in a row that open with the same word', (context) => {
  const opening = (sentence: string): string => sentence.split(' ')[0];
  const same = threes.filter(({ three }) => new Set(three.map(opening)).size === 1 && opening(three[0]) !== '#');
  show(
    context,
    same.map(({ where, three }) => `${where}: “${three.join(' ').slice(0, 200)}”`),
  );
});

test('to look at: a sentence that stands on the page more than once', (context) => {
  // The lists of links repeat themselves, because one source often describes many links.
  const places = new Map<string, string[]>();
  for (const { where, parts } of sentences) {
    if (/, (?:link|note) /.test(where)) continue;
    for (const sentence of parts)
      if (wordsIn(sentence) >= 7) places.set(sentence, [...(places.get(sentence) ?? []), where]);
  }
  const twice = [...places].filter(([, where]) => where.length > 1);
  show(
    context,
    twice.map(([sentence, where]) => `${where.length} times in ${[...new Set(where)].join(', ')}: “${sentence}”`),
  );
});
