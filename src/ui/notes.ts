import { facts } from '../data/facts.ts';
import { esc } from '../text/format.ts';
import { STEPS } from '../text/lesson.ts';
import { allSrc } from '../text/sources.ts';
import { $ } from './dom.ts';

// ---------- numbered notes: the number after a statement opens the sources behind it, and how it was worked out
const NOTES = new Map();
const noteList = (sec) =>
  NOTES.get(sec) ||
  NOTES.set(
    sec,
    sec.id === 'story'
      ? [
          ...[...sec.querySelectorAll('.lede sup[data-f]')].map((m) => m.dataset.f),
          ...STEPS.flatMap((s) => [...s.p.matchAll(/data-f="([^"]+)"/g)].map((m) => m[1])),
        ].filter((k, i, l) => l.indexOf(k) === i)
      : [],
  ).get(sec);
const behind = (f) => {
  const say = [],
    src = [];
  for (const k of f.split(' '))
    if (k.startsWith('link:')) {
      const l = facts().links[k.slice(5)];
      if (l) src.push(...(l.t?.s || []), ...l.s);
    } else if (facts().fact[k]) {
      if (facts().fact[k][0]) say.push(facts().fact[k][0]);
      src.push(...FACTS.fact[k][1]);
    }
  return { say, src: [...new Set(src)].map((i) => facts().src[i]) };
};
const srcLinks = (l) => l.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`);
export function mark(root) {
  if (!facts()?.fact) return;
  for (const m of root.querySelectorAll('sup[data-f]')) {
    const L = noteList(m.closest('section')),
      k = m.dataset.f,
      b = behind(k);
    if (!b.src.length && !b.say.length) {
      m.textContent = '';
      continue;
    }
    if (!L.includes(k)) L.push(k);
    const n = L.indexOf(k) + 1,
      t = m.previousSibling,
      w = t?.nodeType === 3 && !m.closest('.nb') && /\S+$/.exec(t.data);
    if (w) {
      const s = document.createElement('span');
      s.className = 'nb';
      const term =
        !w.index && !/[\p{L}\p{N}]/u.test(w[0]) && t.previousSibling?.nodeType === 1 ? t.previousSibling : '';
      t.data = t.data.slice(0, w.index);
      m.before(s);
      s.append(term, w[0], m);
    }
    m.innerHTML = `<button type="button" aria-label="Note ${n}: sources" aria-haspopup="dialog">${n}</button>`;
  }
}
export function notes() {
  if (!facts()?.fact) return;
  mark(document.body);
  for (const box of document.querySelectorAll('details.cites')) {
    const L = noteList(box.closest('section'));
    for (const k of (box.dataset.f || '').split(' ')) if (k && !L.includes(k)) L.push(k);
    const more = (box.dataset.f || '').split(' '),
      half = box.closest('.rainy,.sunny'),
      own = half && new Set([...[...half.querySelectorAll('sup[data-f]')].map((m) => m.dataset.f), ...more]),
      seen = new Map();
    const li = L.map((k, i) => {
      if (own && !own.has(k)) return '';
      const b = behind(k);
      return `<li value="${i + 1}">${
        b.src
          .map(([t, u]) => {
            const at = seen.get(u);
            if (!at) seen.set(u, i + 1);
            return `<a href="${esc(u)}" title="${esc(t)}" target="_blank" rel="noopener">${at ? 'as in note ' + at : esc(t)}</a>`;
          })
          .join('; ') || esc(b.say[0])
      }</li>`;
    }).join('');
    box.innerHTML = `<summary>Sources for this part: ${seen.size}</summary><ol>${li}</ol>`;
  }
  $('srcs').previousElementSibling.textContent = `All sources, A to Z: ${allSrc().size.toLocaleString('en-GB')}`;
}
function pop(btn, name, html) {
  // the small dark box under a note number or a word
  const p = $('fn'),
    r = btn.getBoundingClientRect();
  p.setAttribute('aria-label', name);
  p.innerHTML = html;
  p.showPopover();
  const w = p.offsetWidth,
    h = p.offsetHeight,
    below = r.bottom + 8 + h < innerHeight || r.top < h + 12;
  p.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left - 24)) + 'px';
  p.style.top = Math.max(10, below ? r.bottom + 8 : r.top - h - 8) + 'px';
}
function openNote(btn) {
  const k = btn.parentNode.dataset.f,
    b = behind(k);
  pop(
    btn,
    'Sources of this statement',
    `<b>Note ${btn.textContent}</b>${b.say.map((t) => `<p>${esc(t)}</p>`).join('')}<ul>${srcLinks(b.src)
      .map((t) => `<li>${t}</li>`)
      .join('')}</ul>`,
  );
}
// The first use of a trading word in each lesson becomes a button that opens its meaning, taken from Words to know.
const TERM = [
  'price-time priority',
  'latency arbitrage',
  'adverse selection',
  'matching engine',
  'market maker',
  'stale quote',
  'order book',
  'price impact',
  'speed bump',
  'bid',
  'ask',
  'spread',
  'tick',
  'ionosphere',
  'dB',
  'hop',
  'frequency',
];
const TERMS = new RegExp(`\\b(${TERM.join('|')})s?\\b`, 'i');
const told = new WeakMap();
export function gloss(root) {
  const sec = root.closest('section'),
    seen = root.id === 'st-p' ? new Set() : told.get(sec) || told.set(sec, new Set()).get(sec),
    w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    L = [];
  while (w.nextNode()) if (!w.currentNode.parentElement.closest('button,a,sup')) L.push(w.currentNode);
  for (let n of L)
    for (let m; n && (m = TERMS.exec(n.data)); ) {
      const k = m[1].toLowerCase(),
        r = n.splitText(m.index);
      n = r.splitText(m[0].length);
      if (seen.has(k)) continue;
      seen.add(k);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'w';
      b.dataset.w = k;
      b.setAttribute('aria-haspopup', 'dialog');
      b.textContent = m[0];
      r.replaceWith(b);
    }
}
function openWord(btn) {
  const t = [...document.querySelectorAll('#words dt')].find(
      (t) =>
        t.textContent.split(',')[0].toLowerCase() === btn.dataset.w ||
        t.textContent.toLowerCase().includes(`(${btn.dataset.w})`),
    ),
    d = t.nextElementSibling.cloneNode(true);
  d.querySelectorAll('sup').forEach((s) => s.remove());
  pop(btn, 'Meaning of this word', `<b>${t.textContent}</b><p>${d.innerHTML}</p><p><a href="#words">Glossary</a></p>`);
}
let noteBtn;
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('sup[data-f] button,button.w');
  if (!b) return;
  noteBtn = b;
  (b.classList.contains('w') ? openWord : openNote)(b);
  if (!e.detail) ($('fn').querySelector('a') || $('fn')).focus({ preventScroll: true });
}); // opened by keyboard: go to the first source, and back to the number when the note closes
$('fn').addEventListener('beforetoggle', (e) => {
  if (e.newState === 'closed' && $('fn').contains(document.activeElement)) noteBtn?.focus({ preventScroll: true });
});
