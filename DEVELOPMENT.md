# Development

A static site with two pages: the map, and a deck at `/how-it-works/` with the lessons, the tables, the glossary, the sources and the method. Each major route has an address of its own, such as `/new-york-to-london/`. It's the same map, opened on that route. The site needs no server code, sets no cookies and loads nothing from other websites. Only Cloudflare adds its Web Analytics script on the live site.

## Commands

You need Node.js 24. The tests also open the page in Google Chrome and leave that part out where Chrome is missing. `npm run pictures` needs Chrome and ffmpeg.

```bash
npm ci
npm run dev
```

| Command            | What it does                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------- |
| `npm ci`           | Installs the four tools that `NOTICE.md` names. None of them is part of the page         |
| `npm run dev`      | Shows all pages and loads them again after every change                                  |
| `npm run check`    | Checks types, code style and the order of imports. `npm run fix` repairs style and order |
| `npm test`         | Runs all tests, about 6 seconds                                                          |
| `npm run data`     | Makes the data files of the page from `research/` and prints what changed                |
| `npm run build`    | Makes `site/` for the web and `latency-atlas-offline.html`, map and deck in one file     |
| `npm run serve`    | Shows `site/` at `http://127.0.0.1:8080`                                                 |
| `npm run pictures` | Records the pictures of the README, the preview for other sites and the still Earths     |

## Folders

| Folder       | What's in it                                                                                                                                                                                                               |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/data/`  | The facts: cities, links, sources, markets, remarks. `npm run data` writes `links.json`, `facts.json`, `fit.json` and `satellite-times.json`                                                                               |
| `src/model/` | The calculations: distances, the fastest route, satellites, the sun, the turns of the globe                                                                                                                                |
| `src/text/`  | Turns numbers and links into words and table rows                                                                                                                                                                          |
| `src/map/`   | Draws the globe, the links, the names and the moving messages                                                                                                                                                              |
| `src/ui/`    | The controls of the map, the card and the race. `state.ts` holds what the visitor has chosen, `update.ts` brings the page up to date with it                                                                               |
| `src/deck/`  | The parts of the deck that answer to the reader: the lesson, the tables, the small maps, the list of links                                                                                                                 |
| `src/style/` | `base.css` for both pages, `map.css` and `deck.css`                                                                                                                                                                        |
| `src/`       | `index.html` and `main.ts` for the map, `deck.html` and `deck.ts` for the deck, `offline.ts` that switches between them in the offline file, `icons.svg` and `footer.html` for both, `types.ts`, the pictures of the Earth |
| `research/`  | What the sources say about every link, city and note. See [the guide](research/README.md)                                                                                                                                  |
| `tools/`     | The build, the data tools and the recorder of the pictures. The first line of each file says what it does                                                                                                                  |
| `test/`      | The tests                                                                                                                                                                                                                  |
| `docs/`      | The pictures of the README                                                                                                                                                                                                 |

`src/model/` and `src/text/` don't touch the page, so the tests and the build use them too.

The map draws a frame only when something asks for one. After a change that the map has to show, set `live.dirty` (`src/ui/state.ts`). For something that moves on its own, call `wake()` (`src/ui/frames.ts`) in every frame until it stands still.

The Earth comes in four steps: a still picture inside the page (`src/stills/`, one for each part of the world, chosen in `src/map/stills.ts`), a small Earth inside the script (`src/data/first-earth.webp`), the pictures `src/*-s.webp`, and the sharp ones `src/*-l.webp`. The map gets ready unseen in front of the still picture and then fades in once. Later pictures and lines wait until nobody moves the map, and then fade in too (`src/ui/load.ts`). If you change one of the pictures `-s`, run `node tools/pictures/first-earth.ts` and then `npm run pictures`.

## Change a number

1. Correct the time, the source and the date in `research/`. [Its guide](research/README.md) says which file.
2. `npm run data` brings it into the page and prints every entry that changed. It also names every link without a source.
3. `npm test`. If a sentence gives the old number, the test names the sentence.

After a new cable, run `npm run data -- --mask <file>`. It works out how much of the cable lies in the sea and how long a detour cables usually make. The mask of land and sea isn't in this repository: 8,192 by 4,096 pixels with one byte each, 0 for sea. After a new city, run `npm run data -- --satellites`. It takes some minutes.

## Add a page for a route

Write the two cities into `majorRoutes` in `src/data/places.ts`. The build makes the page and its line in the sitemap, and leads the way back, such as `/london-to-new-york/`, to the same page. The table of times on the deck links to it, if it has both cities. Add only routes with a published time that people look for, because Google counts many pages that say little as spam.

## Tests

| File                          | What it checks                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `browser.test.ts`             | The pages and the offline file open in Chrome without an error, lead to each other, and fit a phone of 320 pixels                     |
| `routes.test.ts`              | Routes for all pairs of cities in four kinds of weather. None may be faster than light, and bad weather may never make a route faster |
| `links.test.ts`               | Missing sources, unused sources, times that don't fit their records                                                                   |
| `generated.test.ts`           | The data files of the page agree with `research/`                                                                                     |
| `texts.test.ts`               | Figures in the texts against the data, filler, clichés and British spelling                                                           |
| `pages.test.ts`               | Links between the pages, addresses of pages that are gone, and the times and sources on the page of each major route                  |
| `private.test.ts`             | Words from `private-words.txt` and paths of a computer in any file                                                                    |
| `publish.test.ts`             | The upload to Cloudflare, against a server on your computer that answers like it                                                      |
| `second-calculation*.test.ts` | Calculates the sums, routes and satellite times again from the text of the page, without the code of the page                         |

GitHub runs the checks, the tests and the build for every pull request (`.github/workflows/check.yml`).

## Times

All times are one way, in milliseconds. If somebody published a time, we use it, and we halve a time there and back. If nobody did, we multiply the length of the path by the usual detour and divide it by the speed of light in glass (204.2 km per ms) or in air (299.7 km per ms). Satellite times come from our own simulation of 1,584 satellites. The section "Method" on the page has the details.

The page describes three rules in words. These are their limits:

- A known time for the whole trip replaces our chain of links if it is at most 6% longer, or if more than 15% of the chain is calculated cable. If only one of the two uses radio, more than 15% must be calculated and the known time may be at most 10% longer. The time of an ordinary network never replaces a chain with radio.
- The time of an ordinary network replaces an operator's time if it is more than 1% faster.
- We don't use the time of an ordinary network if it is more than one and a half times our own calculation, because its traffic then goes a long way around.

## Put it online

`SITE=https://example.org npm run build` writes the public address into all pages and adds the files for search engines, `404.html` for wrong addresses, `_redirects`, which leads the addresses of removed pages to those that took their place, and `_headers`, which lets browsers keep scripts and pictures for a year. That is safe, because there every file has a hash of its contents in its name, such as `map.1a2b3c4d.js`, so a changed file gets a new name. Then copy `site/` to any static web host. On a host that doesn't know `_headers`, give the same files a long cache time and the pages a short one.

`NAME="Another name"` in front of the command changes the name of the site.

GitHub publishes the page at https://marketsinmilliseconds.com after every merge (`.github/workflows/deploy.yml`): it runs the tests, builds with `SITE`, and uploads `site/` to Cloudflare with `tools/publish.ts`. That script needs only Node.js, so nothing is installed next to the key. New scripts and pictures go online a minute before the pages that need them, because a new version takes some time to reach all of Cloudflare's computers. The scripts and pictures of the last 20 versions stay online for pages that somebody opened earlier. `/files.json` on the site is the list for that. The public address is set in the Cloudflare dashboard, at the Worker `latency-atlas`. To publish again without a merge, open Actions on GitHub, choose "deploy" and press "Run workflow". GitHub needs two secrets for this in the environment `production`: `CLOUDFLARE_API_TOKEN`, which may edit Workers, and `CLOUDFLARE_ACCOUNT_ID`.
