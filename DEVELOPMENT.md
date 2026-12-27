# Development

A static page. It needs no server code, loads nothing from other websites and sets no cookies.

## Commands

You need Node.js 20 or newer, and Python 3.8 or newer for the tests. The two tools for pictures need Node.js 22, Google Chrome and ffmpeg.

```bash
npm ci
npm test
npm run build
npm run serve
```

| Command | What it does |
| --- | --- |
| `npm ci` | Installs [esbuild](https://github.com/evanw/esbuild), the only dependency. It only makes the files smaller |
| `npm test` | Runs all checks side by side, about 15 seconds. `npm test -- -v` prints every detail |
| `npm run build` | Makes `site/` for the web and `latency-atlas-offline.html`, the whole atlas in one file |
| `npm run serve` | Shows `site/` at `http://127.0.0.1:8080` |
| `SITE=https://example.org npm run build` | The same, plus the public address, the extra pages, the sitemap and the other files for search engines |
| `npm run pictures` | Records the pictures of the README and makes the still pictures of the routes |

## Folders

| Folder | What's in it |
| --- | --- |
| `src/` | The page. `data.js`: cities, radio list, remarks. `links.js`: one line per link. `facts.js`: sources, made by a tool. `routes.js`: distances and route search. `sat.js`, `satms.js`: satellite simulation and its times. `earth.js`: the globe. `lists.js`: turns links into words, rows and tables. `learn.js`, `app.js`: lessons and controls. `page.css`: style of the extra pages |
| `pages/` | The extra pages of the public site. `pairs.json`: the words about each pair of cities. `img/`: their pictures. `changed.json`: the day of the last change of each page, written by the build |
| `research/` | The sources of every link, city and note, with addresses, dates and short quotes. `decisions.json`: choices made by hand. `texts.json`: the wording of every link. `short.json`: short names of the sources |
| `tools/` | Scripts that pack the research and test the data |
| `docs/` | Pictures of the README |

## Change a number

1. Correct the entry in `research/` (time, source, date) or add a choice to `research/decisions.json`. Change the wording in `research/texts.json`.
2. `node tools/merge.mjs research research --write` writes the times into `src/links.js`.
3. `node tools/facts.mjs research research src/facts.js` packs the sources. It lists every link without a source.
4. `npm test`, then `npm run build`.

Numbered notes and their sources are in `tools/extra-facts.json`, extra sources of cities in `tools/extra-city.json`.

## Checks

| File | What it checks |
| --- | --- |
| `tools/allpairs.js` | Routes for all pairs of cities in four kinds of weather. None may be faster than light, and bad weather may never make a route faster |
| `tools/audit.js` | Missing sources, unused sources, times that don't fit their records |
| `tools/prose.js` | Figures in the texts against the data |
| `tools/pair.mjs --check` | Every number and every source name in `pages/pairs.json` against the data |
| `tools/slop.mjs` | Filler, clichés and British spelling in the texts |
| `tools/private.mjs` | Words from `private-words.txt` and paths of a computer in any file |
| `tools/recompute.py` | Calculates the sums, routes and satellite times in the texts again, without the code of the page |

Some tools run only when something changes:

- `tools/fit.js` works out the usual detour of cables again, after new links. It needs a mask of land and sea that isn't in this repository, 8,192 by 4,096 pixels with one byte each.
- `tools/satms.js` runs the satellite simulation again, after new cities. Start it once for each part, for example `node tools/satms.js 0 6` to `node tools/satms.js 5 6`, then `node tools/satms.js join 6`.
- `tools/pair.mjs nyc-lon` prints everything the atlas knows about a pair of cities, with the sources.

## Times

All times are one way, in milliseconds. If somebody published a time, we use it, and we halve a time there and back. If nobody did, we multiply the length of the path by the usual detour and divide it by the speed of light in glass (204.2 km per ms) or in air (299.7 km per ms). Satellite times come from our own simulation of 1,584 satellites. The section "Method" on the page has the details.

The page describes three rules in words. These are their limits:

- A known time for the whole trip replaces our chain of links if it is at most 6% longer, or if more than 15% of the chain is calculated cable. If only one of the two uses radio, more than 15% must be calculated and the known time may be at most 10% longer. The time of an ordinary network never replaces a chain with radio.
- The time of an ordinary network replaces an operator's time if it is more than 1% faster.
- We don't use the time of an ordinary network if it is more than one and a half times our own calculation, because its traffic then goes a long way around.

## Put it online

`SITE=https://example.org npm run build` writes the public address into the page and adds the extra pages: one for each pair in `pages/pairs.json`, the tables of times, data centers, radio links and cable links, and the lessons as one text. They come from the same data as the map. Then copy `site/` to any static web host. File names stay the same between versions, so use a short cache time. `404.html` is the page for wrong addresses.

`NAME="Another name"` in front of the command changes the name of the page.

GitHub publishes the page at https://marketsinmilliseconds.com after every merge (`.github/workflows/deploy.yml`): it runs the tests, builds with `SITE`, and uploads `site/` to Cloudflare as described in `wrangler.jsonc`. To publish again without a merge, open Actions on GitHub, choose "deploy" and press "Run workflow". GitHub needs two secrets for this in the environment `production`: `CLOUDFLARE_API_TOKEN`, which may edit Workers and their routes, and `CLOUDFLARE_ACCOUNT_ID`.

To add a pair of cities, write its words into `pages/pairs.json`, run `node tools/stills.mjs nyc-lon` for the picture, and build again.
