// Writes the extra pages of the public site: one page for each important pair of cities, the full tables, and the files for search engines.
// build.mjs calls it when SITE is set. To look at the pages alone: SITE=https://example.org npm run build, then npm run serve.
// All numbers come from the same code as the map (engine.mjs). The words about a pair stand in pages/pairs.json, its picture in pages/img/.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { fileURLToPath } from 'url'; import { engine } from './engine.mjs';
const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), REPO = 'https://github.com/YevhenDiachenko0/latency-atlas';
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), cap = s => s[0].toUpperCase() + s.slice(1), plain = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const TOP = [['times', 'Times'], ['data-centers', 'Data centers'], ['radio-links', 'Radio links'], ['cable-links', 'Cable links'], ['high-frequency-trading', 'High-frequency trading']];
const pairsOf = city => JSON.parse(fs.readFileSync(path.join(here, 'pages/pairs.json'), 'utf8')).map(p => ({ ...p, slug: slug(`${city[p.a].n} ${city[p.b].n}`), name: `${city[p.a].n} to ${city[p.b].n}` }));
// The list at the end of the main page, so that visitors and search engines find the other pages.
export function links() { const { city } = engine(); return `<nav class="band pages" aria-label="More pages"><h2>More pages</h2><ul>${[...TOP.map(([at, n]) => [at, n]), ...pairsOf(city).map(p => [p.slug, p.name])].map(([at, n]) => `<li><a href="/${at}/">${n}</a></li>`).join('')}</ul></nav>\n`; }
const WEATHER = { clear: 'Clear sky', rain: 'Heavy rain on the towers', storm: 'Solar storm', both: 'Rain and solar storm' };

export function pages({ SITE, NAME, out, nb = s => s, src = path.join(here, 'src') }) {
  const X = engine(src, nb), { DATA, FACTS, LIVE, city, route, straight, satStats, ordinary, esc, fmt, kmf, tm, pre, up, path: way, prov, proof, cites, srcs, cityName, rate, bwOf, KIND, linkRank, airRows, airOrder, airKind, airName, airRow, AIR_TABS } = X;
  const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8'), css = fs.readFileSync(path.join(src, 'page.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, '');
  const icons = /<svg width="0" height="0"[\s\S]*?<\/svg>/.exec(html)[0], credit = /<footer id="credit">[\s\S]*?<\/footer>/.exec(html)[0], own = path.join(here, 'pages'), PAIRS = pairsOf(city);
  const made = [], write = (f, t) => { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); return Buffer.byteLength(t); };

  // ---------- one frame for all pages
  function page({ at, title, says, crumb, body, pic, data, needIcons = true, hide }) {
    const url = `${SITE}/${at}/`, img = pic ? `${url}map.jpg` : `${SITE}/preview.jpg`, ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[NAME, SITE + '/'], [crumb, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }, ...(data ? [{ '@context': 'https://schema.org', '@type': 'Dataset', name: title, description: says, url, isAccessibleForFree: true, license: `${REPO}/blob/main/LICENSE`, creator: { '@type': 'Organization', name: NAME, url: SITE + '/' }, distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: url + data }] }] : [])];
    const t = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(says)}">
<meta name="theme-color" content="#071d33">
${hide ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(NAME)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(says)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<style>${css}</style>
<script type="application/ld+json">${JSON.stringify(ld.length > 1 ? ld : ld[0]).replace(/</g, '\\u003c')}</script>
</head>
<body>
<a class="skip" href="#main">Skip to the text</a>
${needIcons ? icons : ''}
<nav aria-label="Pages"><a href="/">${esc(NAME)}</a>${TOP.map(([k, n]) => `<a href="/${k}/"${k === at ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
<main id="main">
${nb(body)}
</main>
${credit}
</body>
</html>
`;
    if (!hide) made.push({ at, t }); return t;
  }
  function footnotes() { // {fact-id} or {link:key} in a text becomes a number, and the list at the end of the page holds the words and the sources
    const L = [], f = id => { if (!id.startsWith('link:')) return FACTS.fact[id]; const l = FACTS.links[id.slice(5)]; return l && ['', [...new Set([...(l.t?.s || []), ...(l.s || []), ...(l.b?.s || []), ...(l.c || []).map(c => c[2])])]]; }; // for a link: the sources of its time, path, bandwidth and other times
    return { mark: t => t.replace(/<sup data-f="([^"]+)"><\/sup>/g, (_, l) => l.split(' ').map(i => `{${i}}`).join('')).replace(/\{([a-z0-9:.-]+)\}/g, (_, id) => { if (!f(id)) throw Error(`pages: no source with the name ${id}`); if (!L.includes(id)) L.push(id); const n = L.indexOf(id) + 1; return `<sup><a href="#n${n}" aria-label="Note ${n}">${n}</a></sup>`; }), list: () => L.length ? `<section><h2>Notes</h2><ol class="notes">${L.map((id, i) => { const [say, s] = f(id); return `<li id="n${i + 1}">${say ? esc(say) + ' ' : ''}${cites(s)}</li>`; }).join('')}</ol></section>` : '' };
  }

  // ---------- a pair of cities
  const table = (head, rows, cls = '') => `<table role="table" class="${cls}"><thead role="rowgroup"><tr role="row">${head.map(h => `<th role="columnheader" scope="col">${h}</th>`).join('')}</tr></thead><tbody role="rowgroup">${rows.map(r => `<tr role="row">${r.map((c, i) => i ? `<td role="cell" data-h="${head[i]}">${c}</td>` : `<th role="rowheader" scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
  const how = r => r.legs.length > 1 ? `Sum of ${r.legs.length} links` : proof(r.legs[0].E), trip = (p, q) => { const sum = { ms: p.ms + q.ms, lim: p.lim || q.lim, est: p.est || q.est, sum: p.sum || q.sum }; return tm(sum); };
  function links(P) { // every link that one of the routes uses, once
    const seen = new Map(); for (const [a, b] of [[P.a, P.b], [P.b, P.a]]) for (const w of Object.keys(WEATHER)) for (const l of route(a, b, w).legs) if (!seen.has(l.E)) seen.set(l.E, l);
    return [...seen.values()].map(({ E, m }) => `<article class="link"><h3><svg class="i" aria-hidden="true"><use href="#i-${{ mw: 'tower', hf: 'wave', fib: 'cable' }[m]}"/></svg>${esc(cityName(E.a))} to ${esc(cityName(E.b))}, ${E.hy ? 'radio and cable' : { mw: 'microwave towers', hf: 'shortwave', fib: 'cable' }[m]}</h3><p class="v"><b>${tm(E)}</b> one way <span class="pf ${proof(E).split(' ')[0].toLowerCase()}">${proof(E)}</span></p>${E.op ? `<p>${esc(E.op.replace(/([^.])$/, '$1.'))}</p>` : ''}${prov(E)}</article>`).join('\n');
  }
  function town(id, told = new Set()) { const c = city[id], once = c.more && !told.has(c.more) ? (told.add(c.more), ' ' + esc(c.more)) : '', s = FACTS.city?.[id] || [], h = c.says || (c.open ? c.lunch ? `${c.open} to ${c.lunch[0]} and ${c.lunch[1]} to ${c.close}` : `${c.open} to ${c.close}` : ''); return `<section class="town"><h3>${esc(c.n)}</h3>${c.mk ? `<p>${esc(c.mk)}${h ? `: ${esc(h)}, local time` : ''}.${once}</p>` : ''}${c.dc?.length ? `<ul class="dc">${c.dc.map(([x, w]) => `<li><b>${esc(x)}</b> ${esc(w)}</li>`).join('')}</ul>` : ''}${c.firms?.length ? `<p><span>Some firms with an office here:</span> ${esc(c.firms.join(', '))}.</p>` : ''}${s.length ? `<details><summary>Sources for ${esc(c.n)}</summary><p>${cites([...new Set(s.flatMap(q => q[1]))])}</p></details>` : ''}</section>`; }
  for (const P of PAIRS) {
    const A = esc(city[P.a].n), B = esc(city[P.b].n), go = {}, back = {}; for (const w of Object.keys(WEATHER)) { go[w] = route(P.a, P.b, w); back[w] = route(P.b, P.a, w); }
    const light = straight(P.a, P.b), sat = satStats(P.a, P.b), net = ordinary(P.a, P.b), best = go.clear, wire = go.both, N = footnotes(), air = best.air, lim = fmt(light.ms);
    const rows = [['Light limit, shortest path', lim, lim, fmt(light.ms * 2), 'Distance and speed of light'], ...(air || back.clear.air ? [[`Fastest in clear weather`, `<b>${tm(best)}</b><small>${esc(way(best))}</small>`, `<b>${tm(back.clear)}</b><small>${esc(way(back.clear))}</small>`, trip(best, back.clear), `${how(best)}${how(back.clear) === how(best) ? '' : `, back: ${how(back.clear).toLowerCase()}`}`]] : []), ['Fastest by cable', `<b>${tm(wire)}</b>`, `<b>${tm(back.both)}</b>`, trip(wire, back.both), how(wire)], ...(net && !net[2] ? [['An ordinary network', fmt(net[0] / 2), fmt(net[0] / 2), fmt(net[0]), `Ordinary network, ${srcs(net[1])}`]] : []), ...(sat ? [['Laser satellites (simulated)', `about ${fmt(sat.ms)}`, `about ${fmt(sat.ms)}`, `about ${fmt(sat.ms * 2)}`, `<a href="/#space">Simulated</a>. We found no such service`]] : [])];
    const title = `${city[P.a].n} to ${city[P.b].n} latency: ${tm(best)} ${air ? (best.legs.every(l => l.m === 'mw') ? 'by microwave' : best.legs.every(l => l.m === 'hf') ? 'by shortwave' : 'by radio and cable') + `, ${tm(wire)} by cable` : 'by cable'}`, says = `${city[P.a].n} to ${city[P.b].n}, one way: ${tm(best)} ${plain(way(best))}, ${air ? `${tm(wire)} by cable, ` : ''}${lim} at the speed of light. Route, companies, data centers, bad weather and sources.`;
    const lead = N.mark(P.lead), text = P.text.map(t => `<p>${N.mark(t)}</p>`).join(''), img = path.join(own, 'img', P.slug + '.jpg'), pic = fs.existsSync(img), some = m => best.legs.some(l => l.m === m), colors = [some('mw') || best.legs.some(l => l.E.hy) ? 'Pink: microwave towers.' : '', some('hf') ? 'Orange: shortwave radio.' : '', 'Blue: cable.', sat ? 'Violet: laser satellites (simulated).' : ''].filter(Boolean).join(' '); // only what the picture shows
    write(`${P.slug}/index.html`, page({ at: P.slug, title, says, crumb: P.name, pic, body: `<header><div><h1>${`${A} to ${B}`.replace(/(New|Hong) /g, '$1\u00a0')} latency</h1><p class="lead">${lead}</p><p><a class="go" href="/#${P.a}-${P.b}">Open this route on the map</a></p></div>${pic ? `<figure><img src="map.jpg" width="1200" height="630" alt="${esc(P.alt)}"><figcaption>${colors}</figcaption></figure>` : ''}</header>
<section><h2>Times</h2>${table(['One way', `${A} to ${B}`, `${B} to ${A}`, 'There and back', 'How we know'], rows, 'five')}<p class="fine">The shortest path is ${kmf(light.len)} km long, from one data center to the other. Others in the same area can be closer together. “Under” is the operator’s upper limit. “About” means a rough figure, a time on an ordinary network, our own calculation or a sum of several links. The time an exchange needs is not included.</p></section>
<section class="text"><h2>The route</h2>${text}</section>
<section><h2>Bad weather</h2>${table(['Weather', `${A} to ${B}`, `${B} to ${A}`], Object.keys(WEATHER).map(w => [WEATHER[w], `<b>${tm(go[w])}</b><small>${esc(way(go[w]))}</small>`, `<b>${tm(back[w])}</b><small>${esc(way(back[w]))}</small>`]))}<p class="fine">Worst case: rain blocks every tower, and a solar storm blocks all shortwave.</p></section>
<section><h2>Links and sources</h2>${links(P)}</section>
<section><h2>Data centers and exchanges</h2><div class="two">${town(P.a)}${town(P.b)}</div></section>
<section><h2>Other routes</h2><ul class="pairs">${PAIRS.filter(q => q !== P).map(q => `<li><a href="/${q.slug}/">${esc(q.name)}</a> <span>${tm(route(q.a, q.b, 'clear'))}</span></li>`).join('')}</ul></section>
${N.list()}` }));
    if (pic) fs.copyFileSync(img, path.join(out, P.slug, 'map.jpg'));
  }

  // ---------- all one-way times
  const csv = rows => rows.map(r => r.map(v => /[",\n]/.test(v = String(v ?? '')) ? `"${v.replace(/"/g, '""')}"` : v).join(',')).join('\n') + '\n', region = DATA.cities.map(c => c.r).filter((r, i, l) => l.indexOf(r) === i), towns = region.flatMap(r => DATA.cities.filter(c => c.r === r)), dot = r => { const k = {}; r.legs.forEach(l => k[l.m] = (k[l.m] || 0) + l.ms); return Object.entries(k).sort((p, q) => q[1] - p[1])[0][0]; }, n3 = v => v == null ? '' : v.toFixed(3);
  const T = [['from', 'to', 'clear_ms', 'clear_label', 'clear_route', 'rain_ms', 'solar_storm_ms', 'rain_and_storm_ms', 'light_ms', 'satellites_simulated_ms']]; for (const a of towns) for (const b of towns) if (a !== b) { const r = Object.keys(WEATHER).map(w => route(a.id, b.id, w)); T.push([a.n, b.n, n3(r[0].ms), pre(r[0]).trim() || 'exact', plain(way(r[0])), n3(r[1].ms), n3(r[2].ms), n3(r[3].ms), n3(straight(a.id, b.id).ms), n3(satStats(a.id, b.id)?.ms)]); }
  write('times/latency-times.csv', csv(T));
  write('times/index.html', page({ at: 'times', crumb: 'Times', data: 'latency-times.csv', title: `Latency between cities: one-way times for ${towns.length} financial centers`, says: `Table of one-way latency between ${towns.length} trading cities, from New York, London and Frankfurt to Tokyo and Singapore, by microwave, shortwave and cable, as a table and as a CSV file.`, body: `<header><div><h1>Latency between ${towns.length} cities</h1><p class="lead">The fastest one-way time we know for each pair, in milliseconds, in clear weather. Rows are the start, columns the end. Trading firms keep their own networks secret, and some may be faster.</p><p><a class="go" href="latency-times.csv" download>Download as CSV</a></p></div></header>
<section class="wide"><p class="key"><span class="mw">Microwave</span><span class="hf">Shortwave</span><span class="fib">Cable</span> The color shows what covers most of the distance.</p><div class="scroll tall"><table class="big"><thead><tr><th scope="col">From</th>${towns.map(c => `<th scope="col"><span>${esc(c.n)}</span></th>`).join('')}</tr></thead><tbody>${towns.map(a => `<tr><th scope="row">${esc(a.n)}</th>${towns.map(b => { if (a === b) return '<td></td>'; const r = route(a.id, b.id, 'clear'); return `<td class="${dot(r)}">${r.ms < 9.95 ? r.ms.toFixed(1) : Math.round(r.ms)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="fine">The CSV file also holds the times in bad weather, the limit set by light, and the label of each time: exact, under (an operator’s limit) or about (calculated, rounded or our own sum).</p></section>
<section><h2>Routes in detail</h2><ul class="pairs">${PAIRS.map(q => `<li><a href="/${q.slug}/">${esc(q.name)}</a> <span>${tm(route(q.a, q.b, 'clear'))}</span></li>`).join('')}</ul></section>` }));

  // ---------- data centers and exchanges by city
  const homes = towns.filter(c => c.dc?.length), told = new Set(); write('data-centers/index.html', page({ at: 'data-centers', crumb: 'Data centers', title: `Stock exchange data center locations in ${homes.length} cities`, says: `Where exchanges run their computers: the data centers of NYSE, Nasdaq, CME, the London Stock Exchange, Euronext, Eurex, Tokyo and others in ${homes.length} cities, with trading hours, firms and sources.`, body: `<header><div><h1>Stock exchange data centers</h1><p class="lead">Exchanges run their computers in data centers, often outside the city. Trading firms rent space in the same building, because every meter of cable costs about 5 nanoseconds.</p></div></header>${region.map(r => { const l = homes.filter(c => c.r === r); return l.length ? `<section><h2>${esc(r)}</h2><div class="two">${l.map(c => town(c.id, told)).join('')}</div></section>` : ''; }).join('')}` }));

  // ---------- all links with their sources
  const ROW = [['from', 'to', 'medium', 'one_way_ms', 'label', 'carried_by', 'bandwidth', 'bandwidth_of', 'sources']], medium = E => ({ mw: 'microwave', hf: 'shortwave', hy: 'radio and cable', fib: 'cable' })[KIND(E)], order = l => [...l].sort(linkRank.top), from = E => { const f = X.FX(E); return [...new Set([...(f?.t?.s || []), ...(f?.s || []), ...(f?.b?.s || [])])].map(i => FACTS.src[i][1]).join(' '); };
  for (const E of order(LIVE)) ROW.push([cityName(E.a), cityName(E.b), medium(E), n3(up(E)), proof(E), X.FX(E)?.n || E.op || '', rate(E), bwOf(E), from(E)]); const file = csv(ROW);
  const card = E => `<article class="link"><h3>${esc(cityName(E.a))} to ${esc(cityName(E.b))}</h3><p class="v"><b>${tm(E)}</b> one way <span class="pf ${proof(E).split(' ')[0].toLowerCase()}">${proof(E)}</span></p>${E.op ? `<p>${esc(E.op.replace(/([^.])$/, '$1.'))}</p>` : ''}${prov(E)}</article>`, wires = order(LIVE.filter(E => KIND(E) === 'fib')), air = order(LIVE.filter(E => KIND(E) !== 'fib')), extra = airRows().filter(q => !q.r);
  write('cable-links/latency-links.csv', file); write('cable-links/index.html', page({ at: 'cable-links', crumb: 'Cable links', needIcons: false, data: 'latency-links.csv', title: `Undersea and land cable latency: ${wires.length} links between cities`, says: `One-way latency of ${wires.length} fiber-optic links between trading cities, with the cable or company, the path, the bandwidth and the sources, as a list and as a CSV file.`, body: `<header><div><h1>Cable latency between cities</h1><p class="lead">${wires.length} fiber-optic links on land and under the sea, with the one-way time, the cable or the company, the bandwidth and the sources. Light in glass covers about 204 km per millisecond.</p><p><a class="go" href="latency-links.csv" download>Download all links as CSV</a></p></div></header><section><h2>Links</h2><nav class="index" aria-label="Links on this page">${wires.map((E, i) => `<a href="#l${i}">${esc(cityName(E.a))} to ${esc(cityName(E.b))} <span>${tm(E)}</span></a>`).join('')}</nav>${wires.map((E, i) => card(E).replace('<article', `<article id="l${i}"`)).join('\n')}</section>` }));
  write('radio-links/index.html', page({ at: 'radio-links', crumb: 'Radio links', title: `Microwave towers and shortwave radio for trading: ${air.length} routes with sources`, says: `Radio links that carry trading data: microwave towers, shortwave and millimeter waves, with one-way latency, operators such as McKay Brothers, Anova and Raft, bandwidth and sources.`, body: `<header><div><h1>Radio links for trading</h1><p class="lead">Radio is faster than cable, because radio waves travel about 47% faster through air than light travels through glass. We found these links in public sources and checked them in December 2026.</p></div></header><section><h2>Links between cities</h2>${air.map(card).join('\n')}</section>${Object.entries(AIR_TABS).map(([k, t]) => { const l = airOrder(extra.filter(q => airKind(q) === k)); return l.length ? `<section><h2>${esc(t)}</h2><ul class="air">${l.map(q => airRow(q).replace(/<button type="button" data-p="([^"]+)">([^<]*)<\/button>/, '<b>$2</b>')).join('')}</ul></section>` : ''; }).join('')}` }));

  // ---------- the lessons of the main page as one text
  const part = (id, from, to) => { const s = html.slice(html.indexOf(`id="${id}"`)); return s.slice(s.indexOf(from) + from.length, s.indexOf(to, s.indexOf(from))); }, NN = footnotes(), lede = NN.mark(part('story', '<p class="lede">', '</p>')), trio = [...html.slice(html.indexOf('<div class="trio two">', html.indexOf('id="story"'))).matchAll(/<div><h3>([^<]+)<\/h3>([\s\S]*?)<\/div>/g)].slice(0, 3); // two blocks of the lesson and the first one on trading costs
  const steps = X.STEPS.map((s, i) => `<section class="step"><div class="text"><h2>${s.h}</h2>${NN.mark(s.p)}</div><div class="books"><figure><figcaption>Chicago, a future on the S&amp;P 500</figcaption>${X.book(s.c, 240, X.apart(s.c), 'futures')}</figure><figure><figcaption>New Jersey, a fund on the same index</figcaption>${X.book(s.n, 7500, X.apart(s.n), 'shares')}</figure></div></section>`).join('\n'), after = trio.map(([, h, p]) => `<h2>${h === 'Effect of fast traders' ? 'Effect on trading costs' : h}</h2>${NN.mark(p)}`).join('');
  // The lesson as a page of its own
  write('high-frequency-trading/index.html', page({ at: 'high-frequency-trading', crumb: 'High-frequency trading', title: 'How high-frequency trading works: one price move in seven steps', says: 'How fast high-frequency trading is, how firms make money with it and who pays: one price move from Chicago to New York, step by step, with sources.', body: `<header><div><h1>How high-frequency trading works</h1><p class="lead">${lede}</p><p><a class="go" href="/#story">Watch it as an animation</a></p></div></header>\n${steps}\n<section class="text after">${after}</section>\n${NN.list()}` }));
  write('404.html', page({ at: '404', hide: true, crumb: 'Not found', needIcons: false, title: `Page not found, ${NAME}`, says: 'This page does not exist.', body: `<header><div><h1>Page not found</h1><p class="lead">The address may have changed. You find all routes and tables on the map.</p><p><a class="go" href="/">Open the map</a></p></div></header>` }));

  // ---------- for search engines: the list of pages with the day of their last real change, and the rules for robots
  const LOG = path.join(own, 'changed.json'), old = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : {}, today = new Date().toISOString().slice(0, 10), now = {};
  const all = [{ at: '', t: html + fs.readFileSync(path.join(src, 'data.js')) + fs.readFileSync(path.join(src, 'links.js')) }, ...made]; for (const { at, t } of all) { const h = crypto.createHash('sha256').update(t.replaceAll(SITE, '')).digest('hex').slice(0, 16), k = at || 'start'; now[k] = old[k]?.[0] === h ? old[k] : [h, today]; }
  fs.writeFileSync(LOG, JSON.stringify(now, null, 1) + '\n');
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map(({ at }) => `<url><loc>${SITE}/${at ? at + '/' : ''}</loc><lastmod>${now[at || 'start'][1]}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  return { X, PAIRS, made };
}
