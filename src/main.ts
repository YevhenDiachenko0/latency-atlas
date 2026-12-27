import { setFacts } from './data/facts.ts';
import { home } from './map/camera.ts';
import { earth } from './map/earth.ts';
import { cam } from './map/projection.ts';
import { city } from './model/routes.ts';
import { moveSats } from './model/satellites.ts';
import { sunAt } from './model/sun.ts';
import { gcv } from './ui/canvas.ts';
import { $, saved } from './ui/dom.ts';
import { hint, inputs, playBtn, scrub } from './ui/input.ts';
import { storyRoom } from './ui/lesson.ts';
import { load, sharpen } from './ui/load.ts';
import { size, tick } from './ui/loop.ts';
import { matrix, menu } from './ui/picker.ts';
import { drawJourney, J } from './ui/race.ts';
import { below } from './ui/sections.ts';
import { live, S } from './ui/state.ts';
import { arrange, autoView, readHash, solve, update } from './ui/update.ts';

for (const m of ['trade', 'shock', 'radio']) {
  const v = saved(`view-${m}`) ?? (m === 'trade' ? saved('view') : null);
  if (v !== null) S.views[m] = +v ? 1 : 0;
}
S.sats = saved('sats') !== '0';
S.deep = saved('deep') === '1';
S.air = saved('air') !== '0';
arrange();
setFacts(window.FACTS); // only the offline file has them already
moveSats(0);
menu();
readHash();
autoView();
cam.m = S.view;
cam.r = 0;
try {
  earth.init(gcv);
} catch (e) {
  earth.gl = null;
  console.error(e);
}
size();
solve();
Object.assign(cam, home(), { lon: city[S.a].lon - 60 });
inputs();
scrub();
hint();
playBtn();
matrix();
update();
below();
live.sec?.scrollIntoView({ behavior: 'instant' });
live.sec = null;
live.booted = true;
gcv.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  earth.ok = false;
});
gcv.addEventListener('webglcontextrestored', () => {
  earth.tex = {};
  earth.init(gcv);
  load().then(() => {
    live.dirty = true;
    sharpen().catch(() => {});
  });
});
const ro = new ResizeObserver(() => {
  size();
  storyRoom();
});
ro.observe($('stage'));
const jo = new ResizeObserver(() => {
  if (J && $('jbox').clientWidth !== J.w) drawJourney();
});
jo.observe($('jbox'));
const io = new IntersectionObserver((e) => {
  live.seen = e.some((q) => q.isIntersecting) || e[0].isIntersecting;
});
io.observe($('hero'));
load()
  .then(() => {
    const t = S.t;
    update(false);
    S.t = Math.min(t, live.R.T || t);
    live.dirty = true;
    sharpen().catch((e) => console.warn('The sharper map did not load', e));
  })
  .catch((e) => {
    $('load').textContent = 'The picture of the Earth didn’t load. The links and numbers still work.';
    console.error(e);
  });
document.fonts?.ready.then(() => {
  drawJourney();
  live.dirty = true;
});
requestAnimationFrame(tick);
setInterval(() => {
  S.sun = sunAt(Date.now());
  live.dirty = true;
}, 60000);
