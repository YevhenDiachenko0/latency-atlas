// The lesson about one price move, step by step, and the table of waiting orders that it shares with the lesson about costs.
// All prices and sizes in the order books are invented. The times are real, and their sources stand on the page.

/** Dollars with two decimals. */
export const formatDollars = (dollars: number): string =>
  dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** A number of shares or futures. */
export const formatCount = (count: number): string => count.toLocaleString('en-US');

/** ask: an offer to sell. bid: an offer to buy. */
export type Side = 'ask' | 'bid';
/** One price of an order book, and what is for sale or wanted there. */
export type BookRow = [
  side: Side,
  price: number,
  size: number,
  /** gone: somebody has bought it. old: the price is stale. hit: the order of the visitor takes it. */
  state?: 'gone' | 'old' | 'hit' | '',
  /** Words instead of the size. */
  note?: string,
  /** How many the order of the visitor takes. */
  taken?: number,
];

/** An order book as a table: sellers above, buyers below. The longest bar stands for `max` and is `wide` percent wide. */
export function orderBookTable(rows: BookRow[], max: number, middle: string, unit: string, wide = 100): string {
  const row = ([side, price, size, state = '', note, taken]: BookRow): string => {
    const width = (Math.max(0.03, size / max) * wide).toFixed(1);
    const share = taken ? `;--t:${(taken / size).toFixed(3)}` : '';
    return `<tr class="${side} ${state}"><th scope="row">${formatDollars(price)}</th><td><i style="width:${width}%${share}"></i><span>${note || formatCount(size)}</span></td></tr>`;
  };
  const part = (side: Side): string => {
    const lines = rows.filter((r) => r[0] === side).map(row);
    return `<tbody>${lines.join('')}</tbody>`;
  };
  const label = (name: string, left: string, right: string): string =>
    `<tbody class="lab ${name}"><tr><th>${left}</th><td>${right}</td></tr></tbody>`;
  return `<table class="book">${label('a', 'price', `${unit} for sale`)}${part('ask')}<tbody class="mid"><tr><td colspan="2">${middle}</td></tr></tbody>${part('bid')}${label('b', '<span class="sr">price</span>', `${unit} wanted`)}</table>`;
}

/** The spread between the best prices that are left. */
function spreadInWords(rows: BookRow[]): string {
  const prices = (side: Side): number[] => rows.filter((r) => r[0] === side && r[3] !== 'gone').map((r) => r[1]);
  const spread = Math.min(...prices('ask')) - Math.max(...prices('bid'));
  return `spread ${spread.toFixed(2)}`;
}

// The future in Chicago: before, at the moment of the big order, and after it.
const FUTURE_BEFORE: BookRow[] = [
  ['ask', 5000.75, 210],
  ['ask', 5000.5, 160],
  ['ask', 5000.25, 80],
  ['bid', 5000, 120],
  ['bid', 4999.75, 170],
  ['bid', 4999.5, 220],
];
const FUTURE_BOUGHT: BookRow[] = [
  ['ask', 5000.75, 210],
  ['ask', 5000.5, 160],
  ['ask', 5000.25, 80, 'gone', 'all bought'],
  ['bid', 5000, 120],
  ['bid', 4999.75, 170],
  ['bid', 4999.5, 220],
];
const FUTURE_AFTER: BookRow[] = [
  ['ask', 5001, 230],
  ['ask', 5000.75, 210],
  ['ask', 5000.5, 160],
  ['bid', 5000.25, 60],
  ['bid', 5000, 120],
  ['bid', 4999.75, 170],
];
// The fund in New Jersey: before, when its prices are old, when the fast trader has bought, and after it.
const FUND_BEFORE: BookRow[] = [
  ['ask', 500.03, 4000],
  ['ask', 500.02, 5000],
  ['ask', 500.01, 6000],
  ['bid', 500, 7000],
  ['bid', 499.99, 5500],
  ['bid', 499.98, 4500],
];
const FUND_STALE: BookRow[] = [
  ['ask', 500.03, 4000],
  ['ask', 500.02, 5000, 'old', '5,000 stale'],
  ['ask', 500.01, 6000, 'old', '6,000 stale'],
  ['bid', 500, 7000],
  ['bid', 499.99, 5500],
  ['bid', 499.98, 4500],
];
const FUND_BOUGHT: BookRow[] = [
  ['ask', 500.03, 4000],
  ['ask', 500.02, 5000, 'gone', 'all bought'],
  ['ask', 500.01, 6000, 'gone', 'all bought'],
  ['bid', 500, 7000],
  ['bid', 499.99, 5500],
  ['bid', 499.98, 4500],
];
const FUND_AFTER: BookRow[] = [
  ['ask', 500.05, 5200],
  ['ask', 500.04, 4600],
  ['ask', 500.03, 4000],
  ['bid', 500.02, 3000],
  ['bid', 500.01, 5000],
  ['bid', 500, 7000],
];

/** One step of the lesson. */
export interface Step {
  /** Time on the clock in ms. */
  t: number;
  /** The order books in Chicago and in New Jersey. */
  c: BookRow[];
  n: BookRow[];
  /** Heading and text. */
  h: string;
  p: string;
  /** Two messages race to the exchange: 1 while they run, 2 when the fast trader has won. */
  race?: 1 | 2;
}
export const STEPS: Step[] = [
  {
    t: 0,
    c: FUTURE_BEFORE,
    n: FUND_BEFORE,
    h: 'The two markets',
    p: '<p>The S&amp;P 500 is an index: one number that follows the shares of about 500 large US companies. At CME, an exchange in Chicago, you can trade a future on it. That’s a contract to buy or sell at a later date, at a price agreed today.<sup data-f="future-def"></sup></p><p>At exchanges in New Jersey you can trade an exchange-traded fund (ETF) that owns the shares in this index.<sup data-f="etf-def"></sup> The future and the fund follow the same index, so their prices move together.<sup data-f="two-places"></sup></p><p>Each table lists the waiting orders of one market. In Chicago the highest price a buyer offers, the bid, is 5,000.00. The lowest price a seller accepts, the ask, is 5,000.25. The gap between them, the spread, is 0.25.<sup data-f="bid-ask-spread"></sup></p>',
  },
  {
    t: 0,
    c: FUTURE_BOUGHT,
    n: FUND_BEFORE,
    h: '0 ms: a big order arrives in Chicago',
    p: '<p>The order reaches CME’s computers in Aurora, about 50 km west of Chicago.<sup data-f="aurora"></sup> It buys all 80 futures for sale at 5,000.25. The next seller wants 5,000.50, so for a moment the spread is 0.50. The price has moved up by one tick, the smallest step possible.<sup data-f="tick-basis-point"></sup></p><p>News about the whole market usually moves the price in Chicago first. From 2005 to 2011, when the two prices didn’t match, the future had moved first in nine out of ten cases.<sup data-f="futures-lead"></sup></p>',
  },
  {
    t: 2,
    c: FUTURE_AFTER,
    n: FUND_STALE,
    h: '2 ms: old prices in New Jersey',
    p: '<p>The future went up by 0.25. One share of the fund costs about a tenth of the index, so its value went up by about 2.5 cents, to about $500.03. But the news hasn’t reached New Jersey yet, so the fund is still for sale at $500.01 and $500.02.</p><p>A price that hasn’t caught up with public news is called a stale quote.</p>',
  },
  {
    t: 4,
    c: FUTURE_AFTER,
    n: FUND_STALE,
    race: 1,
    h: '4 ms: the news arrives by tower',
    p: '<p>Two firms react at the same moment. A market maker, a firm that offers to buy and to sell at the same time, wants to cancel its old offers. A fast trader wants to buy at the old prices first. Both have computers near the exchange in New Jersey, so their orders start there and only the news comes from Chicago.</p><p>This is a race, and usually the message that arrives first wins.<sup data-f="race"></sup> Trading against a stale quote before its owner can change it is called latency arbitrage. Front running is something else: trading ahead of an order you know about. That’s often illegal.<sup data-f="latency-arbitrage"></sup></p>',
  },
  // The gain of the winner: 6,000 shares x 0.02 + 5,000 x 0.01 = 170 dollars.
  {
    t: 4,
    c: FUTURE_AFTER,
    n: FUND_BOUGHT,
    race: 2,
    h: 'Microseconds later: the fast trader is first',
    p: '<p>The exchange handles messages one by one, in the order they arrive.<sup data-f="price-time-priority"></sup> The fast trader was first and bought 6,000 shares at $500.01 and 5,000 at $500.02. At the new price of $500.03 that’s a gain of $170 before fees. The market maker canceled too late and lost the same amount.</p><p>In a study of London shares, the stale quote was canceled in time in about one race in ten.<sup data-f="race-winners"></sup> In half of all races the winner was ahead by 46 microseconds or less.<sup data-f="race-length"></sup></p>',
  },
  {
    t: 7.35,
    c: FUTURE_AFTER,
    n: FUND_AFTER,
    h: '7.35 ms: the news arrives by cable',
    p: '<p>The old offers are gone, and the fund costs $500.03. A firm with only the cable is more than 3 ms late.<sup data-f="link:chi-nyc-mw link:chi-nyc-fib"></sup></p><p>So the race is between firms that use towers. They can’t get much faster than 4 ms, because light needs about 3.97 ms for the shortest path to Secaucus in New Jersey. In 2020 the calculated times of the five fastest lines differed by less than 10 microseconds.<sup data-f="tower-tight"></sup></p>',
  },
  {
    t: 7.35,
    c: FUTURE_AFTER,
    n: FUND_AFTER,
    h: 'Cost for other traders',
    p: '<p>Everybody who trades pays a little for these races. Market makers lose money every time they’re too slow, so they keep the spread slightly wider to earn it back.<sup data-f="adverse-selection"></sup> The London study puts this cost at about £5 on a trade of £100,000.<sup data-f="race-cost-to-others"></sup></p><p>Latency arbitrage helps keep the prices in Chicago and New Jersey close together. But three economists call these races a waste. They propose batch auctions: an exchange collects all orders for a short time, such as a tenth of a second, and trades them at one price.<sup data-f="batch-auctions"></sup> A lead of a few microseconds would then almost never help.</p>',
  },
];

export const bookInChicago = ({ c }: Step): string => orderBookTable(c, 240, spreadInWords(c), 'futures');
export const bookInNewJersey = ({ n }: Step): string => orderBookTable(n, 7500, spreadInWords(n), 'shares');

/** The buttons 1 to 7. */
export const STEP_BUTTONS = STEPS.map(
  ({ h }, i) =>
    `<button type="button" aria-label="Step ${i + 1}: ${h}"${i ? '' : ' aria-current="step"'}>${i + 1}</button>`,
).join('');

/** The two links between the cities, with a dot for the message on each of them. */
export const ROAD = `<svg viewBox="0 0 488 176" role="img" aria-label="The two links from Chicago to New Jersey: radio towers above, a fiber-optic cable below"><g class="tw">${Array.from({ length: 8 }, (_, i) => `<use href="#i-tower" x="${26 + i * 58}" y="26" width="30" height="30"/>`).join('')}</g><path id="rd-air" d="M41 30H447"/><path class="gr" d="M8 58H480"/><path id="rd-fib" d="M41 58C41 128 92 134 150 118S246 96 300 124S447 142 447 58"/><text x="244" y="15" text-anchor="middle" class="ta">radio towers, just under 4 ms</text><text x="244" y="166" text-anchor="middle" class="tf">fiber-optic cable, 7.35 ms</text><text id="rd-t" x="244" y="80" text-anchor="middle"></text><text id="rd-c" x="244" y="95" text-anchor="middle"></text><circle id="dot-fib" cx="41" cy="58" r="6.500"/><circle id="dot-air" cx="41" cy="30" r="6.500"/></svg>`;
