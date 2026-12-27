import { book, cash, lot } from '../text/lesson.ts';
import { $ } from './dom.ts';
import { mark } from './notes.ts';

// ---------- what an order costs
const LEVELS = {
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
let side = 'ask';
const fill = (k, n) => {
  let left = n,
    paid = 0;
  const used = [];
  for (const [p, q] of LEVELS[k]) {
    const v = Math.min(left, q);
    if (v) used.push([p, v]);
    paid += v * p;
    left -= v;
  }
  return { used, avg: paid / n, paid };
};
const cents = (v) => {
  const c = Math.abs(v) * 100;
  return `${c < 9.95 ? c.toFixed(1) : Math.round(c)} cent${c.toFixed(1) === '1.0' ? '' : 's'}`;
};
function costShow() {
  const n = +$('size').value,
    f = fill(side, n),
    buy = side === 'ask',
    mid = 10.01,
    half = 0.01,
    total = Math.abs(f.avg - mid),
    extra = total - half,
    best = LEVELS[side][0],
    back = fill(buy ? 'bid' : 'ask', n),
    round = Math.abs(f.paid - back.paid);
  const rows = [
    ...LEVELS.ask
      .slice()
      .reverse()
      .map(([p, q]) => ['ask', p, q]),
    ...LEVELS.bid.map(([p, q]) => ['bid', p, q]),
  ].map(([k, p, q]) => {
    const u = k === side && f.used.find((z) => z[0] === p);
    return [
      k,
      p,
      q,
      u ? 'hit' : '',
      u ? `${lot(q)}, you ${buy ? 'buy' : 'sell'} ${u[1] === q ? 'all' : lot(u[1])}` : lot(q),
      u && u[1],
    ];
  });
  $('bk-you').innerHTML = book(rows, 1500, 'spread 0.02, middle 10.01', 'shares', 60);
  $('sizev').textContent = `${lot(n)} shares`;
  $('size').style.setProperty('--v', (n - 100) / 39 + '%');
  for (const b of $('side').children) b.setAttribute('aria-pressed', b.dataset.k === side);
  const one = f.used.length === 1;
  $('bill').innerHTML =
    `<p class="cap">Cost of trading at once</p><p class="big2">$${cash(total * n)}</p><p><b>You ${buy ? 'pay' : 'get'} $${cash(f.paid)} for ${lot(n)} shares, $${f.used.length === 1 ? f.avg.toFixed(2) + ' each' : f.avg.toFixed(3) + ' each on average'}.</b> At the middle price it would be $${cash(mid * n)}.</p>
  <dl class="split"><div><dt>Half the spread</dt><dd><i style="width:${(half / 0.06) * 100}%"></i>${cents(half)} a share</dd><dd>$${cash(half * n)}</dd></div><div><dt>Extra for a big order</dt><dd><i class="x" style="width:${Math.max((extra / 0.06) * 100, extra > 1e-6 ? 1 : 0)}%"></i>${extra < 1e-6 ? 'none' : cents(extra) + ' a share'}</dd><dd>$${cash(Math.max(0, extra) * n)}</dd></div></dl><p>${one ? `All your shares trade at the best price, so the order costs only half the spread.` : `Your order uses up everything at the best price, and the rest trades at ${buy ? 'higher' : 'lower'} prices. So your order moves the price, which is called price impact.<sup data-f="price-impact"></sup> Part of the move fades when new orders arrive, but part can stay, because others guess that a big trader knows something. That’s why traders split big orders into small ones.`} ${buy ? 'Buying these shares and selling them' : 'Selling these shares and buying them back'} right away would cost $${cash(round)}, plus fees.</p>`;
  mark($('bill'));
}
export function cost() {
  $('side').onclick = (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (k) {
      side = k;
      costShow();
    }
  };
  $('size').oninput = costShow;
  costShow();
}
