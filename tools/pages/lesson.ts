// The lesson of the main page as one text: one price move step by step, with both order books.
import { orderBookTable, STEPS, spreadInWords } from '../../src/text/lesson.ts';
import { mainPage } from './data.ts';
import { footnotes, type Page } from './frame.ts';

/** The largest order in each book, which gets the longest bar. */
const LARGEST = { chicago: 240, newJersey: 7500 };

/** The text of the main page behind a mark. */
function after(text: string, mark: string): string {
  const at = text.indexOf(mark);
  if (at < 0) throw new Error(`src/index.html lost ${mark}`);
  return text.slice(at + mark.length);
}

/** The first words of the lesson on the main page. */
function firstWords(story: string): string {
  const text = after(story, '<p class="lede">');
  return text.slice(0, text.indexOf('</p>'));
}

/** Two blocks of the lesson and the first one on trading costs: [heading, text]. */
function lastBlocks(story: string): [heading: string, text: string][] {
  const blocks = after(story, '<div class="trio two">').matchAll(/<div><h3>([^<]+)<\/h3>([\s\S]*?)<\/div>/g);
  return [...blocks].slice(0, 3).map(([, heading, text]) => [heading, text]);
}

/** On this page the heading stands without the section that explains it. */
const HEADINGS: Record<string, string> = { 'Effect of fast traders': 'Effect on trading costs' };

export function lessonPage(): Page {
  const story = after(mainPage, 'id="story"');
  const notes = footnotes();
  const lead = notes.mark(firstWords(story));
  const steps = STEPS.map((step) => {
    const chicago = orderBookTable(step.c, LARGEST.chicago, spreadInWords(step.c), 'futures');
    const newJersey = orderBookTable(step.n, LARGEST.newJersey, spreadInWords(step.n), 'shares');
    return `<section class="step"><div class="text"><h2>${step.h}</h2>${notes.mark(step.p)}</div><div class="books"><figure><figcaption>Chicago, a future on the S&amp;P 500</figcaption>${chicago}</figure><figure><figcaption>New Jersey, a fund on the same index</figcaption>${newJersey}</figure></div></section>`;
  });
  const blocks = lastBlocks(story).map(
    ([heading, text]) => `<h2>${HEADINGS[heading] ?? heading}</h2>${notes.mark(text)}`,
  );
  return {
    at: 'high-frequency-trading',
    title: 'How high-frequency trading works: one price move in seven steps',
    description:
      'How fast high-frequency trading is, how firms make money with it and who pays: one price move from Chicago to New York, step by step, with sources.',
    crumb: 'High-frequency trading',
    icons: true,
    body: `<header><div><h1>How high-frequency trading works</h1><p class="lead">${lead}</p><p><a class="go" href="/#story">Watch it as an animation</a></p></div></header>
${steps.join('\n')}
<section class="text after">${blocks.join('')}</section>
${notes.list()}`,
  };
}
