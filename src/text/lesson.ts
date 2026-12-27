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
    p: '<p>The S&amp;P 500 is an index, one number that follows the shares of about 500 large US companies. In Chicago you can trade a future on it, a contract to buy or sell at a later date, at a price agreed today.<sup data-f="future-def"></sup> In New Jersey you can trade an ETF, a fund that owns these shares.<sup data-f="etf-def"></sup> So the two prices move together.<sup data-f="two-places"></sup></p><p>The highest price a buyer offers is the bid, the lowest price a seller accepts is the ask, and the gap between them is the spread.<sup data-f="bid-ask-spread"></sup></p>',
  },
  {
    t: 0,
    c: FUTURE_BOUGHT,
    n: FUND_BEFORE,
    h: '0 ms: a big order arrives in Chicago',
    p: '<p>The order reaches the computers of the exchange CME, about 50 km west of Chicago.<sup data-f="aurora"></sup> It buys all 80 futures for sale at 5,000.25. The next seller wants 5,000.50, so for a moment the spread is 0.50.</p>',
  },
  {
    t: 2,
    c: FUTURE_AFTER,
    n: FUND_STALE,
    h: '2 ms: old prices in New Jersey',
    p: '<p>The future went up by 0.25. One share of the fund costs about a tenth of the index, so a share is now worth about 2.5 cents more, about $500.03. But the news hasn’t reached New Jersey yet, so the fund is still for sale at $500.01 and $500.02. Such an old price is called a stale quote.</p>',
  },
  {
    t: 4,
    c: FUTURE_AFTER,
    n: FUND_STALE,
    race: 1,
    h: '4 ms: the news arrives by tower',
    p: '<p>Two firms with computers near the exchange in New Jersey react at the same moment. A market maker, a firm that offers to buy and to sell at the same time, wants to cancel its old offers. A fast trader wants to buy at the old prices first, which is called latency arbitrage.<sup data-f="latency-arbitrage"></sup> In this race the message that arrives first usually wins.<sup data-f="race price-time-priority"></sup></p>',
  },
  // The gain of the winner: 6,000 shares x 0.02 + 5,000 x 0.01 = 170 dollars.
  {
    t: 4,
    c: FUTURE_AFTER,
    n: FUND_BOUGHT,
    race: 2,
    h: 'Microseconds later: the fast trader is first',
    p: '<p>The fast trader bought 6,000 shares at $500.01 and 5,000 at $500.02. At the fund’s new value of $500.03 that’s a gain of $170 on paper, before fees. The market maker canceled too late and lost the same amount.</p>',
  },
  {
    t: 7.35,
    c: FUTURE_AFTER,
    n: FUND_AFTER,
    h: '7.35 ms: the news arrives by cable',
    p: '<p>Light in glass is a third slower than radio, and the cable takes a longer path, so a firm with only the cable is more than 3 ms late.<sup data-f="link:chi-nyc-mw link:chi-nyc-fib"></sup> So the race is between firms that use towers. They can’t get much faster than 4 ms, because light needs about 3.97 ms for the shortest path to Secaucus in New Jersey.</p>',
  },
  {
    t: 7.35,
    c: FUTURE_AFTER,
    n: FUND_AFTER,
    h: 'Cost for other traders',
    p: '<p>Market makers lose money every time they’re too slow, so they keep the spread slightly wider, and everybody who trades right away pays a little.<sup data-f="adverse-selection"></sup> A study of London shares puts this cost at about £5 on a trade of £100,000.<sup data-f="race-cost-to-others"></sup></p><p>Three economists propose a market where a lead of a few microseconds almost never helps: the exchange collects all orders for a short time, such as a tenth of a second, and trades them at one price.<sup data-f="batch-auctions"></sup></p>',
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
