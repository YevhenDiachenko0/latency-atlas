// What an order costs: the visitor buys or sells shares in an invented order book and sees the bill.
import { book, cash, lot } from '../text/lesson.ts';
import { buttonsOf, onButton } from './buttons.ts';
import { $, press } from './dom.ts';
import { mark } from './notes.ts';

/** Offers to sell (ask) and to buy (bid). */
type Side = 'ask' | 'bid';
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

/** The side of the book that the order takes from: a buyer takes the offers to sell. */
let side: Side = 'ask';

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

type BookRow = [side: Side, price: number, shares: number, state?: string, text?: string, taken?: number];
/** The order book from the highest price to the lowest. The order marks what it takes. */
function bookRows(order: Fill): BookRow[] {
  const action = side === 'ask' ? 'buy' : 'sell';
  const rowsOf = (from: Side): BookRow[] =>
    LEVELS[from].map(([price, waiting]) => {
      const taken = from === side ? order.taken.get(price) : undefined;
      if (!taken) return [from, price, waiting];
      const text = `${lot(waiting)}, you ${action} ${taken === waiting ? 'all' : lot(taken)}`;
      return [from, price, waiting, 'hit', text, taken];
    });
  return [...rowsOf('ask').reverse(), ...rowsOf('bid')];
}

function bill(order: Fill, shares: number): string {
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
    : `Your order uses up everything at the best price, and the rest trades at ${buys ? 'higher' : 'lower'} prices. So your order moves the price, which is called price impact.<sup data-f="price-impact"></sup> Part of the move fades when new orders arrive, but part can stay, because others guess that a big trader knows something. That’s why traders split big orders into small ones.`;
  const bothWays = buys ? 'Buying these shares and selling them' : 'Selling these shares and buying them back';
  return `<p class="cap">Cost of trading at once</p><p class="big2">$${cash(perShare * shares)}</p><p><b>You ${buys ? 'pay' : 'get'} $${cash(order.paid)} for ${lot(shares)} shares, $${each}.</b> At the middle price it would be $${cash(MIDDLE * shares)}.</p>
  <dl class="split"><div><dt>Half the spread</dt><dd><i style="width:${spreadBar}%"></i>${cents(HALF_SPREAD)} a share</dd><dd>$${cash(HALF_SPREAD * shares)}</dd></div><div><dt>Extra for a big order</dt><dd><i class="x" style="width:${extraBar}%"></i>${hasExtra ? `${cents(extra)} a share` : 'none'}</dd><dd>$${cash(Math.max(0, extra) * shares)}</dd></div></dl><p>${why} ${bothWays} right away would cost $${cash(Math.abs(order.paid - back.paid))}, plus fees.</p>`;
}

const slider = $('size', HTMLInputElement);

function show(): void {
  const shares = Number(slider.value);
  const order = fill(side, shares);
  $('bk-you').innerHTML = book(bookRows(order), 1500, 'spread 0.02, middle 10.01', 'shares', 60);
  $('sizev').textContent = `${lot(shares)} shares`;
  // How much of the slider is colored: it goes from 100 to 4,000 shares.
  slider.style.setProperty('--v', `${(shares - 100) / 39}%`);
  for (const button of buttonsOf($('side'))) press(button, button.dataset.k === side);
  $('bill').innerHTML = bill(order, shares);
  mark($('bill'));
}

export function costs(): void {
  onButton($('side'), (button) => {
    side = button.dataset.k === 'bid' ? 'bid' : 'ask';
    show();
  });
  slider.oninput = show;
  show();
}
