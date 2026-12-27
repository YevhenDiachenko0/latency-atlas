// The teaching parts under the map: one price move step by step, what an order costs, and how much fits through each kind of link.
// All prices and sizes in the two order books are invented. Times and bit rates are real and sourced on the page.
const cash = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lot = v => v.toLocaleString('en-US');
const book = (rows, max, mid, unit, wide = 100) => { // rows: [side, price, size, state, note, how many of them the order takes]
  const one = ([s, p, n, st, note, take]) => `<tr class="${s} ${st || ''}"><th scope="row">${cash(p)}</th><td><i style="width:${(Math.max(.03, n / max) * wide).toFixed(1)}%${take ? `;--t:${(take / n).toFixed(3)}` : ''}"></i><span>${note || lot(n)}</span></td></tr>`, lab = (c, h, t) => `<tbody class="lab ${c}"><tr><th>${h}</th><td>${unit} ${t}</td></tr></tbody>`;
  return `<table class="book">${lab('a', 'price', 'for sale')}<tbody>${rows.filter(r => r[0] === 'ask').map(one).join('')}</tbody><tbody class="mid"><tr><td colspan="2">${mid}</td></tr></tbody><tbody>${rows.filter(r => r[0] === 'bid').map(one).join('')}</tbody>${lab('b', '', 'wanted')}</table>`;
};
const FUT0 = [['ask', 5000.75, 210], ['ask', 5000.5, 160], ['ask', 5000.25, 80], ['bid', 5000, 120], ['bid', 4999.75, 170], ['bid', 4999.5, 220]];
const FUT1 = [['ask', 5000.75, 210], ['ask', 5000.5, 160], ['ask', 5000.25, 80, 'gone', 'all bought'], ['bid', 5000, 120], ['bid', 4999.75, 170], ['bid', 4999.5, 220]];
const FUT2 = [['ask', 5001, 230], ['ask', 5000.75, 210], ['ask', 5000.5, 160], ['bid', 5000.25, 60], ['bid', 5000, 120], ['bid', 4999.75, 170]];
const FUN0 = [['ask', 500.03, 4000], ['ask', 500.02, 5000], ['ask', 500.01, 6000], ['bid', 500, 7000], ['bid', 499.99, 5500], ['bid', 499.98, 4500]];
const FUN2 = [['ask', 500.03, 4000], ['ask', 500.02, 5000, 'old', '5,000 stale'], ['ask', 500.01, 6000, 'old', '6,000 stale'], ['bid', 500, 7000], ['bid', 499.99, 5500], ['bid', 499.98, 4500]];
const FUN4 = [['ask', 500.03, 4000], ['ask', 500.02, 5000, 'gone', 'all bought'], ['ask', 500.01, 6000, 'gone', 'all bought'], ['bid', 500, 7000], ['bid', 499.99, 5500], ['bid', 499.98, 4500]];
const FUN5 = [['ask', 500.05, 5200], ['ask', 500.04, 4600], ['ask', 500.03, 4000], ['bid', 500.02, 3000], ['bid', 500.01, 5000], ['bid', 500, 7000]];
const apart = rows => { const v = k => rows.filter(r => r[0] === k && r[3] !== 'gone').map(r => r[1]); return 'spread ' + (Math.min(...v('ask')) - Math.max(...v('bid'))).toFixed(2); };
const STEPS = [ // the winner's gain in step 5: 6,000 shares x 0.02 + 5,000 x 0.01 = 170 dollars
  { t: 0, c: FUT0, n: FUN0, h: 'The two markets', p: '<p>The S&amp;P 500 is an index: one number that follows the shares of about 500 large US companies. At CME, an exchange in Chicago, you can trade a future on it. That’s a contract to buy or sell at a later date, at a price agreed today.<sup data-f="future-def"></sup></p><p>At exchanges in New Jersey you can trade an exchange-traded fund (ETF) that owns the shares in this index.<sup data-f="etf-def"></sup> The future and the fund follow the same index, so their prices move together.<sup data-f="two-places"></sup></p><p>Each table lists the waiting orders of one market. The highest price a buyer offers is the bid, and the lowest price a seller accepts is the ask. The gap between them is the spread.<sup data-f="bid-ask-spread"></sup> In Chicago the bid is 5,000.00, the ask 5,000.25 and the spread 0.25.</p>' },
  { t: 0, c: FUT1, n: FUN0, h: '0 ms: a big order arrives in Chicago', p: '<p>Somebody buys all 80 futures for sale at 5,000.25. The next seller wants 5,000.50, so for a moment the spread is 0.50. The price has moved up by one tick, the smallest step possible.<sup data-f="tick-basis-point"></sup></p><p>News about the whole market usually moves the price in Chicago first. A study of the years 2005 to 2011 looked at moments when the prices of the future and the fund didn’t match. In nine of ten cases the future had moved first.<sup data-f="futures-lead"></sup></p>' },
  { t: 2, c: FUT2, n: FUN2, h: '2 ms: old prices in New Jersey', p: '<p>The future went up by 0.25. One share of the fund costs about a tenth of the index, so its value went up by about 2.5 cents, to about 500.03 dollars. But the news hasn’t reached New Jersey yet, so the fund is still for sale at 500.01 and 500.02.</p><p>A price that hasn’t caught up with public news is called a stale quote.</p>' },
  { t: 4, c: FUT2, n: FUN2, race: 1, h: '4 ms: the news arrives by tower', p: '<p>Two firms react at the same moment. The old offers belong to a market maker, a firm that offers to buy and to sell at the same time. It wants to cancel them before a fast trader buys at the old prices. Both have computers close to the exchange in New Jersey, so only the news has to travel from Chicago.</p><p>This is a race, and usually the message that arrives first wins.<sup data-f="race"></sup> Trading against a stale quote before its owner can change it is called latency arbitrage.<sup data-f="latency-arbitrage"></sup></p>' },
  { t: 4, c: FUT2, n: FUN4, race: 2, h: 'Microseconds later: the fast trader is first', p: '<p>The exchange handles messages one by one, in the order they arrive.<sup data-f="price-time-priority"></sup> The fast trader was first and bought 6,000 shares at 500.01 and 5,000 at 500.02. At the new price of 500.03 that’s a gain of 170 dollars before fees. The market maker canceled too late and lost the same amount.</p><p>In a study of London shares, the stale quote was canceled in time in about one race of ten.<sup data-f="race-winners"></sup> In half of all races the winner was ahead by 46 microseconds or less.<sup data-f="race-length"></sup></p>' },
  { t: 7.35, c: FUT2, n: FUN5, h: '7.35 ms: the news arrives by fiber', p: '<p>The old offers are gone, and the fund already costs 500.03. A firm with only the cable is more than 3 ms late.<sup data-f="link:chi-nyc-mw link:chi-nyc-fib"></sup></p><p>So the race is between firms that use towers. Their lines are almost equally fast: in 2020 the calculated times of the five fastest differed by less than 10 microseconds.<sup data-f="tower-tight"></sup></p>' },
  { t: 7.35, c: FUT2, n: FUN5, h: 'Cost for other traders', p: '<p>Everybody who trades pays a little for these races. Market makers lose money every time they’re too slow, so they keep the spread slightly wider to earn it back.<sup data-f="adverse-selection"></sup> The London study puts this cost at about 5 pounds on a trade of 100,000 pounds. In its model, trading at once would cost 17% less without races.<sup data-f="race-cost-to-others"></sup></p><p>Trades like the one in this example keep the prices in Chicago and New Jersey close together. But three economists call these races a waste. They propose that exchanges collect all orders for a short time, such as a tenth of a second, and trade them at one price.<sup data-f="batch-auctions"></sup> A lead of a few microseconds would then almost never help.</p>' }
];
let stepNow = 0, storyT = 0, storyRun = 0;
function storyDraw(t) { // the two messages on the road at time t
  const a = $('rd-air'), g = $('rd-fib'), put = (dot, path, f) => { const p = path.getPointAtLength(path.getTotalLength() * Math.min(1, f)); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); }; put($('dot-air'), a, t / 4); put($('dot-fib'), g, t / 7.35); $('rd-t').textContent = stepNow ? (t < .005 ? '0' : t.toFixed(t % 1 ? 2 : 0)) + ' ms' : ''; $('rd-c').textContent = stepNow ? 'after the trade in Chicago' : '';
}
let roomAt = 0;
function storyRoom() { // the text box is as high as its longest step, so the page below stays in place
  const b = $('st-p').parentNode, w = b.clientWidth; if (!w || w === roomAt) return; roomAt = w; b.style.minHeight = ''; if (innerWidth <= 620) return;
  const c = b.cloneNode(true), h = c.querySelector('h3'), p = c.querySelector('div'); c.removeAttribute('aria-live'); c.setAttribute('aria-hidden', true); c.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${w}px`; b.after(c);
  b.style.minHeight = Math.max(...STEPS.map(s => { h.textContent = s.h; p.innerHTML = s.p.replace(/<sup[^>]*><\/sup>/g, '<sup>00</sup>'); return c.offsetHeight; })) + 'px'; c.remove();
}
function storyGo(i, quick) {
  const s = STEPS[stepNow = Math.max(0, Math.min(STEPS.length - 1, i))], from = storyT, run = ++storyRun, show = () => { $('bk-chi').innerHTML = book(s.c, 240, apart(s.c), 'futures'); $('bk-nj').innerHTML = book(s.n, 7500, apart(s.n), 'shares'); $('duelers').className = s.race ? 'r' + s.race : ''; $('duelers').setAttribute('aria-hidden', !s.race); };
  storyRoom(); $('st-h').textContent = s.h; $('st-p').innerHTML = s.p; mark($('st-p')); gloss($('st-p')); for (const [k, b] of [...$('st-n').children].entries()) b.setAttribute('aria-current', k === stepNow ? 'step' : 'false'); $('st-back').disabled = !stepNow; $('st-next').textContent = stepNow === STEPS.length - 1 ? 'Start again' : 'Next step';
  if (quick || calm || s.t <= from) { storyT = s.t; storyDraw(s.t); show(); return; }
  const ms = 520 * (s.t - from), t0 = performance.now(), f = now => { if (run !== storyRun) return; const u = Math.min(1, (now - t0) / ms); storyDraw(storyT = from + (s.t - from) * u); u < 1 ? requestAnimationFrame(f) : show(); }; if (s.t - from > 1 && stepNow === 2) show(); requestAnimationFrame(f);
}
function story() {
  const T = [...Array(8)].map((_, i) => `<use href="#i-tower" x="${26 + i * 58}" y="26" width="30" height="30"/>`).join('');
  $('road').innerHTML = `<svg viewBox="0 0 488 176" role="img" aria-label="The two links from Chicago to New Jersey: radio towers above, a fiber cable below"><g class="tw">${T}</g><path id="rd-air" d="M41 30H447"/><path class="gr" d="M8 58H480"/><path id="rd-fib" d="M41 58C41 128 92 134 150 118S246 96 300 124S447 142 447 58"/><text x="244" y="15" text-anchor="middle" class="ta">radio towers, just under 4 ms</text><text x="244" y="166" text-anchor="middle" class="tf">fiber in the ground, 7.35 ms</text><text id="rd-t" x="244" y="80" text-anchor="middle"></text><text id="rd-c" x="244" y="95" text-anchor="middle"></text><circle id="dot-fib" r="6.500"/><circle id="dot-air" r="6.500"/></svg>`;
  $('st-n').innerHTML = STEPS.map((s, i) => `<button type="button" aria-label="Step ${i + 1}: ${s.h}">${i + 1}</button>`).join(''); $('st-n').onclick = e => { const i = [...$('st-n').children].indexOf(e.target.closest('button')); if (i >= 0) storyGo(i); }; $('st-back').onclick = () => storyGo(stepNow - 1); $('st-next').onclick = () => { if (stepNow === STEPS.length - 1) { storyT = 0; storyGo(0, true); } else storyGo(stepNow + 1); }; storyGo(0, true);
}

// ---------- what an order costs
const LEVELS = { ask: [[10.02, 300], [10.03, 500], [10.04, 700], [10.05, 1000], [10.06, 1500]], bid: [[10, 400], [9.99, 600], [9.98, 700], [9.97, 1100], [9.96, 1400]] };
let side = 'ask';
const fill = (k, n) => { let left = n, paid = 0; const used = []; for (const [p, q] of LEVELS[k]) { const v = Math.min(left, q); if (v) used.push([p, v]); paid += v * p; left -= v; } return { used, avg: paid / n, paid }; };
const cents = v => { const c = Math.abs(v) * 100; return `${c < 9.95 ? c.toFixed(1) : Math.round(c)} cent${c.toFixed(1) === '1.0' ? '' : 's'}`; };
function costShow() {
  const n = +$('size').value, f = fill(side, n), buy = side === 'ask', mid = 10.01, half = .01, total = Math.abs(f.avg - mid), extra = total - half, best = LEVELS[side][0], back = fill(buy ? 'bid' : 'ask', n), round = Math.abs(f.paid - back.paid);
  const rows = [...LEVELS.ask.slice().reverse().map(([p, q]) => ['ask', p, q]), ...LEVELS.bid.map(([p, q]) => ['bid', p, q])].map(([k, p, q]) => { const u = k === side && f.used.find(z => z[0] === p); return [k, p, q, u ? 'hit' : '', u ? `${lot(q)}, you ${buy ? 'buy' : 'sell'} ${u[1] === q ? 'all' : lot(u[1])}` : lot(q), u && u[1]]; });
  $('bk-you').innerHTML = book(rows, 1500, 'spread 0.02, middle 10.01', 'shares', 60); $('sizev').textContent = `${lot(n)} shares`; $('size').style.setProperty('--v', (n - 100) / 39 + '%'); for (const b of $('side').children) b.setAttribute('aria-pressed', b.dataset.k === side);
  const one = f.used.length === 1;
  $('bill').innerHTML = `<p class="cap">Cost of trading at once</p><p class="big2">$${cash(total * n)}</p><p><b>You ${buy ? 'pay' : 'get'} $${cash(f.paid)} for ${lot(n)} shares, ${f.used.length === 1 ? f.avg.toFixed(2) + ' each' : f.avg.toFixed(3) + ' each on average'}.</b> At the middle price it would be $${cash(mid * n)}.</p>
  <dl class="split"><div><dt>Half the spread</dt><dd><i style="width:${half / .06 * 100}%"></i>${cents(half)} a share</dd><dd>$${cash(half * n)}</dd></div><div><dt>Worse prices</dt><dd><i class="x" style="width:${Math.max(extra / .06 * 100, extra > 1e-6 ? 1 : 0)}%"></i>${extra < 1e-6 ? 'nothing' : cents(extra) + ' a share'}</dd><dd>$${cash(Math.max(0, extra) * n)}</dd></div></dl><p>${one ? `All your shares trade at the best price, so the order costs only half the spread.` : `Your order uses up everything at the best price, and the rest trades at ${buy ? 'higher' : 'lower'} prices. So your order moves the price, which is called price impact.<sup data-f="price-impact"></sup> Part of the move fades when new orders arrive, but part can stay, because others guess that a big trader knows something. That’s why traders split big orders into small ones.`} ${buy ? 'Buying these shares and selling them' : 'Selling these shares and buying them back'} right away would cost $${cash(round)}, plus fees.</p>`; mark($('bill'));
}
function cost() { $('side').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) { side = k; costShow(); } }; $('size').oninput = costShow; costShow(); }

// ---------- how much fits through
const RATES = [ // name, what exactly, bit rate, printed rate, colour, source title, source url
  ['Shortwave radio', 'one trading link from Chicago to London, tested in 2023: a 6-bit code every 5 ms', 1200, '1.2 kbit/s', 'hf', 'hf-audit-rate'],
  ['Towers, one customer', 'sold by ICE from New Jersey to Toronto and by SIX from Zurich to Frankfurt, 2026', 1e7, '10 Mbit/s', 'mw', 'mw-six-10 mw-ice-toronto'],
  ['Towers, one radio channel', 'middle value of 15 networks from Chicago to New Jersey, 2012', 1.65e8, '165 Mbit/s', 'mw', 'mw-radio-rate mw-anova-dc'],
  ['Short links in New Jersey', 'Anova’s lasers, 2026', 1e10, '10 Gbit/s', 'mw', 'nj-10g'],
  ['One laser between satellites', 'Starlink’s stated maximum in January 2026', 2e11, '200 Gbit/s', 'sat', 'sat-starlink lasers-v3'],
  ['One fiber pair at sea', 'two glass fibers, one for each direction, as designed for a new ocean cable, 2024', 2e13, '20 Tbit/s', 'fib', 'fib-pair fibre-pair-two'],
  ['Hollow-core fiber', 'one fiber over 1,439 km in a lab test, 2025', 2.56e13, '25.6 Tbit/s', 'fib', 'hcf-tests'],
  ['A whole ocean cable', 'Dunant, Virginia to France, 12 fiber pairs, 2021', 2.5e14, '250 Tbit/s', 'fib', 'cab-dunant']
];
const MSGS = { code: [6, 'a 6-bit code'], add: [288, 'news of one new order, 36 bytes'], fix: [1200, 'an order sent as text, about 150 bytes'], burst: [5.11e8, 'all US option prices in the busiest 10 ms, about 0.5 gigabits'] };
let msg = 'code';
const span = s => { const u = [[1, 's'], [1e-3, 'ms'], [1e-6, 'µs'], [1e-9, 'ns']]; for (const [k, n] of u) if (s >= k * .995) { const v = s / k; return `${v >= 99.5 ? Math.round(v).toLocaleString('en-GB') : v >= 9.95 ? v.toFixed(0) : v.toFixed(1)} ${n}`; } return 'under 1 ns'; };
const long = s => s >= 172800 ? `${Math.round(s / 86400).toLocaleString('en-GB')} days` : s >= 7200 ? `${Math.round(s / 3600)} hours` : span(s);
const TICKS = [[1, '1 kbit/s'], [4, '1 Mbit/s'], [7, '1 Gbit/s'], [10, '1 Tbit/s']];
function ratesShow() {
  const [n] = MSGS[msg]; for (const b of $('msgs').children) b.setAttribute('aria-pressed', b.dataset.k === msg);
  $('rates').innerHTML = RATES.map(([a, d, r, t, c, k]) => `<li style="--c:${MED[c].c}"><b>${a}</b><small>${d}<sup data-f="${k}"></sup></small><span class="rt">${TICKS.map(([x]) => `<u style="--x:${x}"></u>`).join('')}<i style="--n:${(Math.log10(r) - 2).toFixed(3)};width:calc((100% - 92px)*${((Math.log10(r) - 2) / 12.4).toFixed(4)})"></i><em>${t}</em></span><span class="tt">${long(n / (r > 1e13 ? 8e11 : r))}</span></li>`).join(''); mark($('rates'));
}
function rates() { $('aft-hf').textContent = tm(route('chi', 'lon', 'clear')); $('aft-fib').textContent = tm(route('chi', 'lon', 'both')); $('msgs').innerHTML = Object.entries(MSGS).map(([k, [, t]]) => `<button type="button" data-k="${k}">${t[0].toUpperCase() + t.slice(1)}</button>`).join(''); $('msgs').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) { msg = k; ratesShow(); } }; ratesShow(); }
function learn() { story(); cost(); rates(); }
