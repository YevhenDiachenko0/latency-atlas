// The teaching parts under the map: one price move step by step, what an order costs, and how much fits through each kind of link.
// All prices and sizes in the two order books are invented. Times and bit rates are real and sourced on the page.
export const cash = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const lot = (v) => v.toLocaleString('en-US');
export const book = (rows, max, mid, unit, wide = 100) => {
  // rows: [side, price, size, state, note, how many of them the order takes]
  const one = ([s, p, n, st, note, take]) =>
      `<tr class="${s} ${st || ''}"><th scope="row">${cash(p)}</th><td><i style="width:${(Math.max(0.03, n / max) * wide).toFixed(1)}%${take ? `;--t:${(take / n).toFixed(3)}` : ''}"></i><span>${note || lot(n)}</span></td></tr>`,
    lab = (c, h, t) => `<tbody class="lab ${c}"><tr><th>${h}</th><td>${unit} ${t}</td></tr></tbody>`;
  return `<table class="book">${lab('a', 'price', 'for sale')}<tbody>${rows
    .filter((r) => r[0] === 'ask')
    .map(one)
    .join('')}</tbody><tbody class="mid"><tr><td colspan="2">${mid}</td></tr></tbody><tbody>${rows
    .filter((r) => r[0] === 'bid')
    .map(one)
    .join('')}</tbody>${lab('b', '', 'wanted')}</table>`;
};
const FUT0 = [
  ['ask', 5000.75, 210],
  ['ask', 5000.5, 160],
  ['ask', 5000.25, 80],
  ['bid', 5000, 120],
  ['bid', 4999.75, 170],
  ['bid', 4999.5, 220],
];
const FUT1 = [
  ['ask', 5000.75, 210],
  ['ask', 5000.5, 160],
  ['ask', 5000.25, 80, 'gone', 'all bought'],
  ['bid', 5000, 120],
  ['bid', 4999.75, 170],
  ['bid', 4999.5, 220],
];
const FUT2 = [
  ['ask', 5001, 230],
  ['ask', 5000.75, 210],
  ['ask', 5000.5, 160],
  ['bid', 5000.25, 60],
  ['bid', 5000, 120],
  ['bid', 4999.75, 170],
];
const FUN0 = [
  ['ask', 500.03, 4000],
  ['ask', 500.02, 5000],
  ['ask', 500.01, 6000],
  ['bid', 500, 7000],
  ['bid', 499.99, 5500],
  ['bid', 499.98, 4500],
];
const FUN2 = [
  ['ask', 500.03, 4000],
  ['ask', 500.02, 5000, 'old', '5,000 stale'],
  ['ask', 500.01, 6000, 'old', '6,000 stale'],
  ['bid', 500, 7000],
  ['bid', 499.99, 5500],
  ['bid', 499.98, 4500],
];
const FUN4 = [
  ['ask', 500.03, 4000],
  ['ask', 500.02, 5000, 'gone', 'all bought'],
  ['ask', 500.01, 6000, 'gone', 'all bought'],
  ['bid', 500, 7000],
  ['bid', 499.99, 5500],
  ['bid', 499.98, 4500],
];
const FUN5 = [
  ['ask', 500.05, 5200],
  ['ask', 500.04, 4600],
  ['ask', 500.03, 4000],
  ['bid', 500.02, 3000],
  ['bid', 500.01, 5000],
  ['bid', 500, 7000],
];
export const apart = (rows) => {
  const v = (k) => rows.filter((r) => r[0] === k && r[3] !== 'gone').map((r) => r[1]);
  return 'spread ' + (Math.min(...v('ask')) - Math.max(...v('bid'))).toFixed(2);
};
export const STEPS = [
  // the winner's gain in step 5: 6,000 shares x 0.02 + 5,000 x 0.01 = 170 dollars
  {
    t: 0,
    c: FUT0,
    n: FUN0,
    h: 'The two markets',
    p: '<p>The S&amp;P 500 is an index: one number that follows the shares of about 500 large US companies. At CME, an exchange in Chicago, you can trade a future on it. That’s a contract to buy or sell at a later date, at a price agreed today.<sup data-f="future-def"></sup></p><p>At exchanges in New Jersey you can trade an exchange-traded fund (ETF) that owns the shares in this index.<sup data-f="etf-def"></sup> The future and the fund follow the same index, so their prices move together.<sup data-f="two-places"></sup></p><p>Each table lists the waiting orders of one market. In Chicago the highest price a buyer offers, the bid, is 5,000.00. The lowest price a seller accepts, the ask, is 5,000.25. The gap between them, the spread, is 0.25.<sup data-f="bid-ask-spread"></sup></p>',
  },
  {
    t: 0,
    c: FUT1,
    n: FUN0,
    h: '0 ms: a big order arrives in Chicago',
    p: '<p>The order reaches CME’s computers in Aurora, about 50 km west of Chicago.<sup data-f="aurora"></sup> It buys all 80 futures for sale at 5,000.25. The next seller wants 5,000.50, so for a moment the spread is 0.50. The price has moved up by one tick, the smallest step possible.<sup data-f="tick-basis-point"></sup></p><p>News about the whole market usually moves the price in Chicago first. From 2005 to 2011, when the two prices didn’t match, the future had moved first in nine out of ten cases.<sup data-f="futures-lead"></sup></p>',
  },
  {
    t: 2,
    c: FUT2,
    n: FUN2,
    h: '2 ms: old prices in New Jersey',
    p: '<p>The future went up by 0.25. One share of the fund costs about a tenth of the index, so its value went up by about 2.5 cents, to about $500.03. But the news hasn’t reached New Jersey yet, so the fund is still for sale at $500.01 and $500.02.</p><p>A price that hasn’t caught up with public news is called a stale quote.</p>',
  },
  {
    t: 4,
    c: FUT2,
    n: FUN2,
    race: 1,
    h: '4 ms: the news arrives by tower',
    p: '<p>Two firms react at the same moment. A market maker, a firm that offers to buy and to sell at the same time, wants to cancel its old offers. A fast trader wants to buy at the old prices first. Both have computers near the exchange in New Jersey, so their orders start there and only the news comes from Chicago.</p><p>This is a race, and usually the message that arrives first wins.<sup data-f="race"></sup> Trading against a stale quote before its owner can change it is called latency arbitrage. Front running is something else: trading ahead of an order you know about. That’s often illegal.<sup data-f="latency-arbitrage"></sup></p>',
  },
  {
    t: 4,
    c: FUT2,
    n: FUN4,
    race: 2,
    h: 'Microseconds later: the fast trader is first',
    p: '<p>The exchange handles messages one by one, in the order they arrive.<sup data-f="price-time-priority"></sup> The fast trader was first and bought 6,000 shares at $500.01 and 5,000 at $500.02. At the new price of $500.03 that’s a gain of $170 before fees. The market maker canceled too late and lost the same amount.</p><p>In a study of London shares, the stale quote was canceled in time in about one race in ten.<sup data-f="race-winners"></sup> In half of all races the winner was ahead by 46 microseconds or less.<sup data-f="race-length"></sup></p>',
  },
  {
    t: 7.35,
    c: FUT2,
    n: FUN5,
    h: '7.35 ms: the news arrives by cable',
    p: '<p>The old offers are gone, and the fund costs $500.03. A firm with only the cable is more than 3 ms late.<sup data-f="link:chi-nyc-mw link:chi-nyc-fib"></sup></p><p>So the race is between firms that use towers. They can’t get much faster than 4 ms, because light needs about 3.97 ms for the shortest path. In 2020 the calculated times of the five fastest lines differed by less than 10 microseconds.<sup data-f="tower-tight"></sup></p>',
  },
  {
    t: 7.35,
    c: FUT2,
    n: FUN5,
    h: 'Cost for other traders',
    p: '<p>Everybody who trades pays a little for these races. Market makers lose money every time they’re too slow, so they keep the spread slightly wider to earn it back.<sup data-f="adverse-selection"></sup> The London study puts this cost at about £5 on a trade of £100,000.<sup data-f="race-cost-to-others"></sup></p><p>Latency arbitrage helps keep the prices in Chicago and New Jersey close together. But three economists call these races a waste. They propose batch auctions: an exchange collects all orders for a short time, such as a tenth of a second, and trades them at one price.<sup data-f="batch-auctions"></sup> A lead of a few microseconds would then almost never help.</p>',
  },
];
