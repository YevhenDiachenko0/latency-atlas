// What an order costs in an invented order book: the book with what the order takes, and the bill. And what day trading brought in.
import { type BookRow, formatCount, formatDollars, orderBookTable, type Side } from './lesson.ts';

/** What waits at each price, the best price first. */
const LEVELS: Record<Side, [price: number, shares: number][]> = {
  ask: [
    [10.02, 300],
    [10.03, 500],
    [10.04, 700],
    [10.05, 1000],
    [10.06, 1500],
  ],
  bid: [
    [10, 400],
    [9.99, 600],
    [9.98, 700],
    [9.97, 1100],
    [9.96, 1400],
  ],
};
/** The price in the middle between the two best prices, and the way from there to each of them. */
const MIDDLE = 10.01;
const HALF_SPREAD = 0.01;
/** A bar of the bill that fills the whole width, in dollars a share. */
const WIDEST_BAR = 0.06;
const NOTHING = 1e-6;

interface Fill {
  /** How many shares the order takes at each price. */
  taken: Map<number, number>;
  paid: number;
  average: number;
}
/** The order takes the best price first, then the next one, until it's complete. */
function fill(from: Side, shares: number): Fill {
  const taken = new Map<number, number>();
  let left = shares;
  let paid = 0;
  for (const [price, waiting] of LEVELS[from]) {
    const take = Math.min(left, waiting);
    if (take) taken.set(price, take);
    paid += take * price;
    left -= take;
  }
  return { taken, paid, average: paid / shares };
}

function cents(dollars: number): string {
  const value = dollars * 100;
  const text = value < 9.95 ? value.toFixed(1) : String(Math.round(value));
  return `${text} cent${text === '1.0' ? '' : 's'}`;
}

/** The order book from the highest price to the lowest. The order marks what it takes. */
function bookRows(side: Side, order: Fill): BookRow[] {
  const action = side === 'ask' ? 'buy' : 'sell';
  const rowsOf = (from: Side): BookRow[] =>
    LEVELS[from].map(([price, waiting]) => {
      const taken = from === side ? order.taken.get(price) : undefined;
      if (!taken) return [from, price, waiting];
      const text = `${formatCount(waiting)}, you ${action} ${taken === waiting ? 'all' : formatCount(taken)}`;
      return [from, price, waiting, 'hit', text, taken];
    });
  return [...rowsOf('ask').reverse(), ...rowsOf('bid')];
}

function bill(side: Side, order: Fill, shares: number): string {
  const buys = side === 'ask';
  const onePrice = order.taken.size === 1;
  const perShare = Math.abs(order.average - MIDDLE);
  const extra = perShare - HALF_SPREAD;
  const hasExtra = extra >= NOTHING;
  const back = fill(buys ? 'bid' : 'ask', shares);
  const each = onePrice ? `${order.average.toFixed(2)} each` : `${order.average.toFixed(3)} each on average`;
  const spreadBar = (HALF_SPREAD / WIDEST_BAR) * 100;
  // Even a very small extra cost stays visible.
  const extraBar = Math.max((extra / WIDEST_BAR) * 100, hasExtra ? 1 : 0);
  const why = onePrice
    ? 'All your shares trade at the best price, so the order costs only half the spread.'
    : `Your order uses up everything at the best price, and the rest trades at ${buys ? 'higher' : 'lower'} prices. So your order moves the price, which is called price impact.<sup data-f="price-impact"></sup> It’s why traders split big orders into small ones.`;
  const bothWays = buys ? 'Buying these shares and selling them' : 'Selling these shares and buying them back';
  return `<p class="cap">Cost of trading right away</p><p class="big2">$${formatDollars(perShare * shares)}</p><p><b>You ${buys ? 'pay' : 'get'} $${formatDollars(order.paid)} for ${formatCount(shares)} shares, $${each}.</b> At the middle price it would be $${formatDollars(MIDDLE * shares)}.</p>
  <dl class="split"><div><dt>Half the spread</dt><dd><i style="width:${spreadBar}%"></i>${cents(HALF_SPREAD)} a share</dd><dd>$${formatDollars(HALF_SPREAD * shares)}</dd></div><div><dt>Extra for a big order</dt><dd><i class="x" style="width:${extraBar}%"></i>${hasExtra ? `${cents(extra)} a share` : 'none'}</dd><dd>$${formatDollars(Math.max(0, extra) * shares)}</dd></div></dl><p>${why} ${bothWays} right away would cost $${formatDollars(Math.abs(order.paid - back.paid))}, plus fees.</p>`;
}

/** Everything that the lesson shows for one order. */
export interface Cost {
  /** The size of the order in words. */
  size: string;
  book: string;
  bill: string;
  /** The cost in one sentence, for screen readers. */
  inShort: string;
}
/** An order that buys from the offers ("ask") or sells to the buyers ("bid"). */
export function costOf(side: Side, shares: number): Cost {
  const order = fill(side, shares);
  const size = `${formatCount(shares)} shares`;
  return {
    size,
    book: orderBookTable(bookRows(side, order), 1500, 'spread 0.02, middle 10.01', 'shares', 60),
    bill: bill(side, order, shares),
    inShort: `Trading ${size} right away costs $${formatDollars(Math.abs(order.average - MIDDLE) * shares)}.`,
  };
}

/** The people of the study who day traded on more than 300 days: 33 rows of 47. It counts exactly 47 who made a profit after fees, and that is one row. */
const PEOPLE_PER_ROW = 47;
const ROWS = 33;
/** So many of the last row earned more than the starting pay of a bank teller. */
const GOOD_PAY = 8;
/** One dot for each day trader of the study, with those who made a profit in the lowest row. */
export function dayTraderDots(): string {
  const dots = (row: number, from: number, to: number): string =>
    Array.from({ length: to - from }, (_, i) => `M${from + i + 0.5} ${row + 0.5}h0`).join('');
  const lost = Array.from({ length: ROWS - 1 }, (_, row) => dots(row, 0, PEOPLE_PER_ROW)).join('');
  // A gap of one row sets the lowest one apart.
  const lowest = ROWS;
  return `<svg viewBox="0 0 ${PEOPLE_PER_ROW} ${ROWS + 1}" aria-hidden="true"><path d="${lost}"/><path class="kept" d="${dots(lowest, GOOD_PAY, PEOPLE_PER_ROW)}"/><path class="paid" d="${dots(lowest, 0, GOOD_PAY)}"/></svg><p>One dot is one of these 1,551 people. The lowest row made a profit, and the eight dark dots earned more than a new bank teller, about $54 a day.<sup data-f="day-trading"></sup></p>`;
}
