// Records the pictures of the README. The page gets a clock of its own that moves one step per picture, so the result is always the same.
// Usage: node tools/gif.mjs [scene ...]     Without names it records all scenes. Needs Google Chrome on a Mac and ffmpeg.
import { execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { serve } from './serve.mjs'; import { chrome, nap } from './chrome.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = 951, RATIO = 585 / 951, TICK = 14; // width and shape of the pictures, milliseconds between two drawing steps
// at: when it happens, in milliseconds. move: the pointer goes there. click, type: what a reader would do. zoom: below 1 shows more of the page. top: the scene starts there.
const step = at => [{ at, move: '#st-next' }, { at: at + 900, click: '#st-next' }];
const SCENES = {
  race: { hash: '#nyc-tyo', ms: 7700 },
  rain: { hash: '#chi-nyc', ms: 9100, steps: [{ at: 1900, move: '#wx [data-k=rain]' }, { at: 2800, click: '#wx [data-k=rain]' }] },
  news: { hash: '#shock-nyc', ms: 9000, step: 100, out: 720 },
  price: { hash: '#story', ms: 11900, zoom: .8, top: '#story .units', steps: [...step(300), { at: 3300, click: '#st-next' }, { at: 5700, click: '#st-next' }, { at: 8300, click: '#st-next' }] },
  links: { hash: '#links', ms: 9100, zoom: .85, top: '#links .tabs', steps: [{ at: 300, move: '#ledq' }, { at: 1200, click: '#ledq' }, { at: 1400, type: 'Chicago', into: '#ledq' }, { at: 2900, move: '#ledger details:nth-child(3) summary' }, { at: 3900, click: '#ledger details:nth-child(3) summary' }] },
};
const CLOCK = `(() => { const raf = requestAnimationFrame.bind(window), st = setTimeout.bind(window), ct = clearTimeout.bind(window), pn = performance.now.bind(performance), dn = Date.now.bind(Date); let on = false, now = 0, off = 0, id = 1e6; const Q = new Map(), T = new Map();
  performance.now = () => on ? now : pn(); Date.now = () => on ? off + now : dn();
  window.requestAnimationFrame = f => { if (on) { Q.set(++id, f); return id; } return raf(t => { if (on) Q.set(++id, f); else f(t); }); }; const caf = cancelAnimationFrame.bind(window); window.cancelAnimationFrame = i => { if (!Q.delete(i)) caf(i); };
  window.setTimeout = (f, d = 0, ...a) => { if (on) { T.set(++id, { f: () => f(...a), t: now + d }); return id; } return st(f, d, ...a); }; window.clearTimeout = i => { if (!T.delete(i)) ct(i); };
  const P = { x: innerWidth * .62, y: innerHeight * .7, from: null, to: null, t0: 0, ring: 1e9 }; let el;
  const draw = () => { if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;display:none'; el.innerHTML = '<i style="position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;border:2px solid #fff;box-sizing:border-box"></i><svg width="26" height="26" viewBox="0 0 24 24" style="position:absolute;left:-3px;top:-2px;filter:drop-shadow(0 1px 2px #0009)"><path d="M3 2l7 19 2.600-7.600L20 11z" fill="#fff" stroke="#071d33" stroke-width="1.400"/></svg>'; document.documentElement.append(el); }
    if (P.to) { const u = Math.min(1, (now - P.t0) / 850), e = u * u * (3 - 2 * u); P.x = P.from.x + (P.to.x - P.from.x) * e; P.y = P.from.y + (P.to.y - P.from.y) * e; } el.style.transform = 'translate(' + P.x + 'px,' + P.y + 'px)'; const r = (now - P.ring) / 420; el.firstChild.style.opacity = r >= 0 && r < 1 ? 1 - r : 0; el.firstChild.style.transform = 'scale(' + (.35 + .65 * Math.max(0, Math.min(1, r))) + ')'; };
  const mid = s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return s.includes('#wx') ? { x: r.right - 9, y: r.bottom - 5 } : { x: r.left + Math.min(r.width / 2, 150), y: r.top + r.height / 2 }; };
  window.REC = { freeze() { now = pn(); off = dn() - now; on = true; }, paint: () => new Promise(r => raf(() => raf(r))), move(s) { draw(); el.style.display = ''; P.from = { x: P.x, y: P.y }; P.to = mid(s); P.t0 = now; }, click(s) { P.ring = now; const e = document.querySelector(s); if (e.matches('input')) e.focus(); else e.click(); }, key(s, v) { const e = document.querySelector(s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); },
    tick(d) { now += d; for (const [i, x] of [...T]) if (x.t <= now) { T.delete(i); x.f(); } const q = [...Q.values()]; Q.clear(); for (const f of q) f(now); for (const a of document.getAnimations()) { const end = a.effect.getComputedTiming().endTime; if (a.playState === 'running') a.pause(); const t = (a.currentTime ?? 0) + d; if (t >= end) a.finish(); else a.currentTime = t; } if (el) draw(); } }; })()`;
async function record(name, port) {
  const sc = SCENES[name], zoom = sc.zoom || 1, W = Math.round(OUT / zoom), H = Math.round(OUT * RATIO / zoom), STEP = sc.step || 70, TICKS = Math.round(STEP / TICK), tab = await chrome({ w: W, h: H, scale: zoom }), tmp = tab.tmp;
  const { js, send, shot, close } = tab; await send('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/src/index.html${sc.hash}` }); await nap(5500); // the map loads and the camera flies to the route
  if (sc.top) { await js(`scrollTo({ top: document.querySelector('${sc.top}').getBoundingClientRect().top + scrollY - 62, behavior: 'instant' }); 1`); await nap(900); }
  await js('REC.freeze(); S.t = 0; hold = 0; S.play = true; dirty = true; REC.tick(1); S.t = 0; dirty = true; REC.tick(1); REC.paint().then(() => 1)');
  const n = Math.round(sc.ms / STEP), todo = (sc.steps || []).map(s => ({ ...s })); for (let i = 0; i < n; i++) { const t = i * STEP;
    for (const s of todo) if (!s.done && s.at <= t) { if (s.type) { const c = Math.min(s.type.length, 1 + Math.floor((t - s.at) / 140)); await js(`REC.key('${s.into}', '${s.type.slice(0, c)}')`); s.done = c === s.type.length; } else { await js(s.move ? `REC.move('${s.move}')` : `REC.click('${s.click}')`); s.done = true; } }
    await js(`for (let i = 0; i < ${TICKS}; i++) REC.tick(${STEP / TICKS}); REC.paint().then(() => 1)`); await shot(path.join(tmp, String(i).padStart(4, '0') + '.png'), { optimizeForSpeed: true }); }
  const out = path.join(root, 'docs', name + '.gif');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(1000 / STEP), '-i', path.join(tmp, '%04d.png'), '-filter_complex', `[0]scale=${sc.out || OUT}:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, '-loop', '0', out]);
  if (process.env.KEEP) { fs.mkdirSync(process.env.KEEP, { recursive: true }); for (const i of [0, .25, .5, .75, .99]) { const k = Math.floor(i * n); fs.copyFileSync(path.join(tmp, String(k).padStart(4, '0') + '.png'), path.join(process.env.KEEP, `${name}-${k}.png`)); } }
  await close(); console.log(name.padEnd(8), n, 'pictures', (fs.statSync(out).size / 1048576).toFixed(1) + ' MB');
}
const names = process.argv.slice(2); for (const n of names) if (!SCENES[n]) throw Error(`no scene ${n}, choose from ${Object.keys(SCENES).join(', ')}`);
fs.mkdirSync(path.join(root, 'docs'), { recursive: true }); const server = await serve(root, 0); await Promise.all((names.length ? names : Object.keys(SCENES)).map(n => record(n, server.address().port))); server.close(); process.exit(0);
