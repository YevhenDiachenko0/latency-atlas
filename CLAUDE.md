# CLAUDE.md

Markets in Milliseconds is a static site with two pages, the map and the deck. It shows how fast trading data travels between cities by microwave towers, shortwave radio, cables and simulated laser satellites. People use it to learn about trading. A wrong number teaches them something wrong, so accuracy comes first, then simple words, then looks.

`DEVELOPMENT.md` explains the folders and how to change a number.

## Commands

```bash
npm ci          # Node.js 24
npm run dev     # both pages, load again after every change
npm run data    # research/ into src/data/
npm run fix     # code style and order of imports
npm run check   # types, code style, imports
npm test        # all tests, about 6 seconds
npm run build   # site/ and latency-atlas-offline.html
```

Run `npm test` after every change of data or text, and `npm run check` after every change of code. Look at the page in a browser after every change of layout.

## Numbers

- Times are one way, in milliseconds. Halve a time that is there and back, and check which of the two a source means. News stories often don't say.
- Every link needs a source with address and date. If nobody publishes a time, use a public measurement, or calculate it and show the calculation.
- Labels: Published (the operator says so), Upper limit ("under"), Rough figure (rounded or second-hand), Ordinary network (measured there, a private line may be faster), Calculated. "About" stands before the last three. Never print an operator's claim as a measurement.
- Bandwidth: say what the figure covers, one customer, one line, one fiber pair or the whole cable.
- Satellite times are a simulation. Say so wherever they appear.
- Never change `src/data/links.json` or `src/data/facts.json` by hand. Change `research/`, then run `npm run data`. `research/README.md` explains the files.
- Quotes from sources: 15 words at most. Draw cable paths yourself, never copy them from a licensed map.
- If a site refuses automated reading, leave it and look for another source.

## Texts

The goal: simple, important, interesting, informative. Never clever.

- Headings name the thing in one to three words: "Sources", not "Every link, and where its number comes from".
- Write what a person would just write. If a sentence can go and the reader loses no fact, no condition and no step, it goes.
- Short sentences, plain verbs, "you" and "we". American spelling. "December 26, 2026".
- No dash as punctuation, no semicolon, no exclamation mark, no emoji.
- No warm-up, no summary at the end, no question that the next words answer, no "not X, but Y" when nobody said X.
- Explain a term before you use it, or put it in the glossary.
- No counts that tell the reader nothing, such as how many cities, links or sources there are.
- Never cut any other number, a unit, a date, a name or a condition such as "under", "about" or "in 2015".

## Code

- Two pages and no more: the map in `src/index.html`, everything else in `src/deck.html`. The last lines of both stand in `src/footer.html`. The build writes the map once more for each route in `majorRoutes` (`src/data/places.ts`), so that search engines find it. No list of these pages on the site.
- Our code has no libraries, no web fonts, no requests to other servers and no cookies. Keep it like that. Cloudflare adds its Web Analytics script on the live site.
- TypeScript, strict. No `any`, no `!`, no ignored errors. Every file starts with a line that says what it does.
- Facts go into `src/data/`, calculations into `src/model/`, words into `src/text/`. These three never touch the page. Drawing goes into `src/map/`, controls of the map into `src/ui/`, the parts of the deck into `src/deck/`.
- Plain names: `drawCard`, not `dc`. A comment says why, not what.
- It has to work offline, from 320 pixels wide, by touch, by keyboard, with reduced motion, in Safari and in Chrome.
- `site/` and the offline file are made by the build. Don't edit them.

## Public repository

- No names, mail addresses, keys, local paths or notes about people. `private-words.txt` (one word per line, never committed) lists words that stop the build.
- Only files that build, check or explain the page. No scripts for one use, no drafts, no notes about the work.
- Dependencies: exact versions, MIT license only. TypeScript is the one exception. GitHub Actions are pinned to a commit.
- New data from others: check the license first, then add it to `NOTICE.md`.
