import { city, EDGES, LIVE } from '../model/routes.ts';
import { esc } from '../text/format.ts';
import { cityName, proof, prov } from '../text/links.ts';
import { FX } from '../text/sources.ts';
import { KIND, linkRank, linkRow, linkSay } from '../text/tables.ts';
import { $ } from './dom.ts';
import { AKA, plain } from './picker.ts';

// Every link with its evidence, one row each. The details of a row are written when it is opened.
const LED = { m: 'all', q: '', by: 'top', all: false };
export function ledger() {
  const words = (E) =>
      plain(
        [cityName(E.a), cityName(E.b), AKA[E.a] || '', AKA[E.b] || '', E.op || '', FX(E)?.n || '', FX(E)?.r || ''].join(
          ' ',
        ),
      ),
    q = plain(LED.q),
    n = { all: LIVE.length };
  for (const E of LIVE) n[KIND(E)] = (n[KIND(E)] || 0) + 1;
  $('ledkind').innerHTML = Object.entries({
    all: 'All',
    mw: 'Microwave',
    hf: 'Shortwave',
    hy: 'Radio and cable',
    fib: 'Cable',
  })
    .map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === LED.m}">${t} ${n[k]}</button>`)
    .join('');
  const rank = linkRank,
    by = LED.by === 'top' && q ? 'ms' : LED.by;
  const rows = LIVE.filter(
      (E) => (LED.m === 'all' || KIND(E) === LED.m) && q.split(' ').every((w) => !w || words(E).includes(w)),
    ).sort(rank[by]),
    show = LED.all ? rows : rows.slice(0, 10);
  for (const b of document.querySelectorAll('#ledhead [data-by]')) b.setAttribute('aria-pressed', b.dataset.by === by);
  $('ledsum').textContent = rows.length
    ? `${show.length < rows.length ? show.length + ' of ' : ''}${rows.length} link${rows.length === 1 ? '' : 's'}, ${{ top: 'main cities first', ms: 'fastest first', name: 'by name', bw: 'highest bandwidth first' }[by]}`
    : '';
  $('ledger').innerHTML =
    show.map(linkRow).join('') || '<p class="none">Nothing found. Try a city, a cable name or a company.</p>';
  $('ledall').hidden = LED.all || rows.length <= show.length;
  $('ledall').textContent = `Show all ${rows.length}`;
  $('ledsay').textContent = linkSay();
  const n5 = {};
  for (const E of LIVE) n5[proof(E)] = (n5[proof(E)] || 0) + 1;
  for (const e of document.querySelectorAll('.kinds5 [data-n]')) e.textContent = n5[e.dataset.n] || 0;
}
export function ledgers() {
  $('ledger').addEventListener(
    'toggle',
    (e) => {
      const d = e.target;
      if (!d.open || d.children.length > 1) return;
      const E = EDGES[+d.dataset.i],
        v = document.createElement('div');
      v.className = 'more';
      v.innerHTML = `${E.op ? `<p>${esc(E.op)}</p>` : ''}${prov(E)}<button type="button" class="see" data-p="${E.a}-${E.b}" ${city[E.a] && city[E.b] ? '' : 'hidden'}>Show on map</button>`;
      d.append(v);
    },
    true,
  );
  $('ledkind').onclick = (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (k) {
      LED.m = k;
      LED.all = false;
      ledger();
      document.querySelector(`#ledkind [data-k=${k}]`).focus({ preventScroll: true });
    }
  };
  $('ledhead').onclick = (e) => {
    const k = e.target.closest('button')?.dataset.by;
    if (k) {
      LED.by = LED.by === k ? 'top' : k;
      ledger();
    }
  };
  $('ledq').oninput = (e) => {
    LED.q = e.target.value;
    LED.all = false;
    ledger();
  };
  $('ledall').onclick = () => {
    LED.all = true;
    ledger();
    $('ledger').querySelector('details:nth-child(11) summary')?.focus({ preventScroll: true });
  };
}
