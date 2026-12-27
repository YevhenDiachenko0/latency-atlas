import { setFacts } from '../data/facts.ts';
import { earth, relief } from '../map/earth.ts';
import { unpack } from '../map/land.ts';
import { EDGES } from '../model/routes.ts';
import { card } from './card.ts';
import { $ } from './dom.ts';
import { metro, tokyo } from './metro.ts';
import { notes } from './notes.ts';
import { airList } from './radio.ts';
import { ledger } from './sources.ts';
import { live } from './state.ts';

// ---------- start
const ASSETS = window.ATLAS || {}; // the offline copy carries its pictures inside the page
async function pull(k, step, tries = 3) {
  let r;
  try {
    r = await fetch(ASSETS[k] || k + '.webp');
    if (!r.ok) throw Error(k);
  } catch (e) {
    if (tries < 2) throw e;
    await new Promise((ok) => setTimeout(ok, 400));
    return pull(k, step, tries - 1);
  }
  if (!step || !r.body) return createImageBitmap(await r.blob());
  const rd = r.body.getReader(),
    ch = [];
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    ch.push(value);
    step(value.length);
  }
  return createImageBitmap(new Blob(ch, { type: 'image/webp' }));
}
export async function load() {
  // a light Earth first, the sharp one afterwards
  const names = ['sdf', 'elev', 'shade', 'night'],
    got = {};
  let n = 0;
  await Promise.all(
    names.map(async (k) => {
      got[k] = await pull(k + '-s', (d) => {
        n += d;
        $('load').textContent = `Loading the Earth, ${Math.min(99, Math.round(n / 4100))}%`;
      });
    }),
  );
  relief.c = relief.read(got.sdf);
  relief.e = relief.read(got.elev);
  for (const E of EDGES)
    if (E.m === 'fib') {
      E.shore = [];
      let w = relief.land(...E.pts[0]);
      const L = E.pts.map((p) => relief.land(...p));
      for (let i = 1; i < L.length; i++)
        if (L[i] !== w) {
          let j = i;
          while (j < L.length && L[j] === L[i]) j++;
          if (E.cum[Math.min(j, L.length - 1)] - E.cum[i] > 45) {
            E.shore.push(i);
            w = L[i];
          } else i = j - 1;
        }
    }
  if (earth.gl) {
    for (const k of names) earth.setTex(k, got[k]);
    earth.ok = true;
  }
  $('load').hidden = true;
}
const still = () =>
  new Promise((ok) => {
    const f = () => (live.fly ? setTimeout(f, 120) : ok());
    setTimeout(f, 300);
  });
const script = (name, has) =>
  has()
    ? Promise.resolve()
    : new Promise((ok, no) => {
        const q = document.createElement('script');
        q.src = name;
        q.onload = ok;
        q.onerror = no;
        document.head.append(q);
      });
export async function sharpen() {
  script('facts.js', () => window.FACTS)
    .then(() => {
      setFacts(window.FACTS);
      const y = $('card').scrollTop;
      card();
      $('card').scrollTop = y;
      ledger();
      airList();
      notes();
    })
    .catch(() => console.warn('The source list did not load'));
  await script('geo.js', () => window.GEO);
  unpack();
  live.dirty = true;
  metro();
  tokyo();
  if (!earth.gl) return;
  const max = earth.gl.getParameter(earth.gl.MAX_TEXTURE_SIZE),
    lean = navigator.connection?.saveData,
    big = max >= 8192 && !lean && Math.max(innerWidth, innerHeight) > 1000;
  for (const [k, on] of [
    ['night', !lean],
    ['sdf', max >= 8192 && !lean],
    ['shade', big],
  ])
    if (on) {
      const b = await pull(k + '-l');
      await still();
      earth.setTex(k, b);
      b.close?.();
      live.dirty = true;
    }
}
