import { frame, go, home, unproject } from '../map/camera.ts';
import { hit, hits, LAB, measureUI, UI } from '../map/network.ts';
import { cam } from '../map/projection.ts';
import { RAD, wrap } from '../model/geometry.ts';
import { city, route } from '../model/routes.ts';
import { esc, fmt, ico, tm } from '../text/format.ts';
import { fcv } from './canvas.ts';
import { card, clock } from './card.ts';
import { $, find, calm, save, wide } from './dom.ts';
import { between } from './loop.ts';
import { metro, tokyo } from './metro.ts';
import { matrix, open, shut } from './picker.ts';
import { drawJourney, J } from './race.ts';
import { live, S } from './state.ts';
import { arrange, readHash, setMode, setN, setPair, setView, status, update, wx } from './update.ts';

const finger = matchMedia('(pointer:coarse)').matches;
const TAP = finger ? 'Tap' : 'Click';
// ---------- input
const near = (x, y, d = 24) => {
  let b = null,
    m = d;
  for (const [id, px, py] of hits) {
    const q = Math.hypot(px - x, py - y);
    if (q < m) {
      m = q;
      b = id;
    }
  }
  const l =
    m > 9 &&
    LAB.find((q) => q.id && x > q.b[0] - 4 && x < q.b[0] + q.b[2] + 4 && y > q.b[1] - 6 && y < q.b[1] + q.b[3] + 6);
  return l ? l.id : b;
};
export function tip(id, x, y) {
  const t = $('tip');
  if (!id) {
    t.hidden = true;
    return;
  }
  const c = city[id],
    k = clock(c),
    other = S.pick || (S.mode === 'shock' ? S.a : null),
    r = other && other !== id ? route(other, id, wx()) : null;
  t.innerHTML = `<b>${esc(c.n)}</b><span>${esc((c.dc?.[0] || [''])[0])}</span><span>${esc(k.now)}${c.open ? `. ${esc(c.mk)}: ${k.open ? 'open now' : 'closed now'}` : ''}</span>${r ? `<span class="v">${tm(r)} from ${esc(city[other].n)}</span>` : ''}${S.pick && id !== S.pick ? `<span>${TAP} to end the route here</span>` : !S.pick && id !== S.a ? `<span>${TAP} to ${S.mode === 'shock' ? 'send the news from' : 'start a route'} here</span>` : ''}`;
  t.hidden = false;
  const w = t.offsetWidth,
    h = t.offsetHeight,
    at = [
      [x + 16, y + 16],
      [x - w - 16, y + 16],
      [x + 16, y - h - 16],
      [x - w - 16, y - h - 16],
    ].map(([p, q]) => [Math.max(8, Math.min(cam.w - w - 8, p)), Math.max(8, Math.min(cam.h - h - 8, q))]),
    [X, Y] = at.find(([p, q]) => !UI.some((u) => hit([p, q, w, h], u))) || at[0];
  t.style.left = X + 'px';
  t.style.top = Y + 'px';
}
export function toStage(far) {
  // up to the map; the link at the top then leads back to the same place in the lesson
  if (!far && wide.matches) return;
  const s = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('body>section'),
    k = $('howto'),
    f = document.activeElement;
  if (s) {
    const y = s.getBoundingClientRect().top;
    k.textContent = 'Back to where you were';
    k.onclick = (e) => {
      e.preventDefault();
      k.onclick = null;
      k.textContent = 'How it works';
      scrollTo({ top: scrollY + s.getBoundingClientRect().top - y, behavior: calm ? 'auto' : 'smooth' });
      if (s.contains(f)) f.focus({ preventScroll: true });
    };
  }
  $('hero').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  $('stage').focus({ preventScroll: true });
}
export function inputs() {
  const st = $('stage'),
    P = new Map();
  let moved = 0,
    pinch = 0,
    mid = null,
    from = null,
    held = false;
  const zoomAt = (f, x, y) => {
    // keeps the place under the pointer where it is; all the way out, the Earth moves back to the middle
    live.fly = null;
    S.own = true;
    const h = home(),
      k = cam.k * f,
      p = x == null ? null : unproject(x, y);
    if (f < 1 && k <= h.k * 1.05) {
      go(S.view ? { ...h, lon: cam.lon } : h, 600);
      return;
    }
    cam.k = Math.min(9000, k);
    if (p)
      for (let i = 0; i < 4; i++) {
        const q = unproject(x, y);
        if (!q) break;
        cam.lon = wrap(cam.lon + wrap(p[0] - q[0]));
        cam.lat = Math.max(-75, Math.min(80, cam.lat + p[1] - q[1]));
      }
    live.dirty = true;
  };
  const pan = (dx, dy) => {
    live.fly = null;
    S.own = true;
    const q = cam.r * cam.m,
      ex = dx * Math.cos(q) - dy * Math.sin(q),
      ey = dx * Math.sin(q) + dy * Math.cos(q);
    cam.lon = wrap(cam.lon - ex / cam.k / RAD / Math.max(0.35, Math.cos(cam.lat * RAD)));
    cam.lat = Math.max(-75, Math.min(80, cam.lat + ey / cam.k / RAD));
    live.dirty = true;
  };
  fcv.addEventListener('pointerdown', (e) => {
    P.set(e.pointerId, [e.clientX, e.clientY]);
    moved = pinch = 0;
    from = [e.clientX, e.clientY];
    held = e.pointerType !== 'touch';
    fcv.setPointerCapture(e.pointerId);
  });
  fcv.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false },
  );
  fcv.addEventListener('pointermove', (e) => {
    const b = st.getBoundingClientRect(),
      x = e.clientX - b.left,
      y = e.clientY - b.top;
    S.ptr = [x, y];
    if (P.has(e.pointerId)) {
      const p = P.get(e.pointerId),
        dx = e.clientX - p[0],
        dy = e.clientY - p[1];
      P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) {
        const [q, r] = [...P.values()],
          d = Math.hypot(q[0] - r[0], q[1] - r[1]),
          m = [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2];
        if (pinch) {
          pan(m[0] - mid[0], m[1] - mid[1]);
          zoomAt(d / pinch, m[0] - b.left, m[1] - b.top);
        }
        pinch = d;
        mid = m;
        moved = 99;
        return;
      }
      moved += Math.abs(dx) + Math.abs(dy);
      if (!held) {
        const X = Math.abs(e.clientX - from[0]),
          Y = Math.abs(e.clientY - from[1]);
        if (X < 8 || X < Y) return;
        held = true;
      } // one finger up or down scrolls the page, so only a sideways drag turns the Earth
      if (moved > 5) {
        pan(dx, dy);
        tip(null);
      }
      return;
    }
    const id = near(x, y);
    fcv.style.cursor = id ? 'pointer' : 'grab';
    if (id !== S.hover) {
      S.hover = id;
      live.dirty = true;
    }
    tip(id, x, y);
  });
  const up = (e) => {
    const b = st.getBoundingClientRect();
    if (P.delete(e.pointerId) && moved < 6 && e.type === 'pointerup') {
      const id = near(e.clientX - b.left, e.clientY - b.top, e.pointerType === 'touch' ? 34 : 24);
      if (id) pickCity(id);
      else unpick();
    }
    if (P.size < 2) pinch = 0;
  };
  fcv.addEventListener('pointerup', up);
  fcv.addEventListener('pointercancel', up);
  fcv.addEventListener('pointerleave', () => {
    if (S.hover) {
      S.hover = null;
      live.dirty = true;
    }
    S.ptr = null;
    tip(null);
  });
  st.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const b = st.getBoundingClientRect();
      zoomAt(
        Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0055)),
        e.clientX - b.left,
        e.clientY - b.top,
      );
    },
    { passive: false },
  );
  st.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (d) {
      e.preventDefault();
      pan(...d);
    } else if (e.key === '+' || e.key === '=') zoomAt(1.45);
    else if (e.key === '-') zoomAt(1 / 1.45);
    else if (e.key === '0') frame(900);
  });
  $('zin').onclick = () => zoomAt(1.45);
  $('zout').onclick = () => zoomAt(1 / 1.45);
  $('fit').onclick = () => frame(900);
  $('rad').onclick = () => {
    S.air = !S.air;
    save('air', +S.air);
    const t = S.t;
    live.hold = 0;
    update(false);
    matrix();
    S.t = Math.min(t, live.R.T);
  };
  $('opt').onclick = () => {
    const o = $('xtra').hidden;
    $('xtra').hidden = !o;
    $('opt').setAttribute('aria-expanded', o);
    $('hero').style.setProperty('--fh', $('foot').offsetHeight + 'px');
  };
  $('sats').onclick = () => {
    S.sats = !S.sats;
    save('sats', +S.sats);
    const t = S.t;
    live.hold = 0;
    update(false);
    S.t = Math.min(t, live.R.T);
  };
  $('v-map').onclick = () => setView(0);
  $('v-globe').onclick = () => setView(1);
  for (const k of ['from', 'to', 'famous']) $(k).onclick = () => (S.menu === k ? shut() : open(k));
  addEventListener('pointerdown', (e) => {
    if (S.menu && !e.target.closest('#picker,#from,#to,#famous')) shut(false);
  });
  $('swap').onclick = () => setPair(S.b, S.pick && S.pick !== S.b ? S.pick : S.a);
  $('m-trade').onclick = () => setMode('trade');
  $('m-shock').onclick = () => setMode('shock');
  $('m-radio').onclick = () => setMode('radio');
  $('airmap').onclick = () => {
    setMode('radio');
    toStage(true);
  };
  $('play').onclick = () => {
    S.play = !S.play;
    if (S.play && S.t >= live.R.T && !live.R.hand) S.t = 0;
    playBtn();
  };
  $('pace').onclick = () => {
    S.pace = { 1: 2, 2: 0.4, 0.4: 1 }[S.pace];
    playBtn();
  };
  const weather = (k) => {
    S.sc = k;
    S.wxT = performance.now();
    update(false);
    S.t = calm ? 1e9 : 0;
    live.hold = 0;
    matrix();
  };
  $('card').addEventListener('change', (e) => {
    if (e.target.name === 'sc') {
      const id = e.target.id;
      weather(e.target.value);
      find(id)?.focus({ preventScroll: true });
    }
  });
  $('wxt').onclick = (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (k) {
      weather(k);
      document.querySelector(`#wxt [data-k=${k}]`).focus({ preventScroll: true });
    }
  };
  $('wx').onclick = (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (k) {
      weather(k);
      document.querySelector(`#wx [data-k=${k}]`).focus({ preventScroll: true });
    }
  };
  $('more').onclick = () => {
    S.deep = !S.deep;
    save('deep', +S.deep);
    if (S.deep && S.det && wide.matches) {
      S.det = false;
      card();
    }
    drawJourney();
    measureUI();
    if (wide.matches) frame(500);
  };
  $('card').addEventListener('click', (e) => {
    if (e.target.closest('#det')) {
      S.det = !S.det;
      if (S.det && S.deep && wide.matches) {
        S.deep = false;
        drawJourney();
      }
      card();
      const c = $('card'),
        h = S.det && c.querySelector('.deep h3');
      if (h && wide.matches) {
        h.tabIndex = -1;
        c.scrollTop = h.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 14;
        h.focus({ preventScroll: true });
      } else {
        c.scrollTop = 0;
        $('det').focus({ preventScroll: true });
      }
      measureUI();
      frame(500);
    }
  });
  wide.addEventListener('change', () => {
    arrange();
    card();
    status();
    drawJourney();
    measureUI();
    frame(1);
  });
  matchMedia('(max-width:560px)').addEventListener('change', () => (metro(), tokyo()));
  $('card').addEventListener('click', (e) => {
    const b = e.target.closest('[data-to]'),
      q = e.target.closest('[data-p]'),
      g = e.target.closest('[data-g]');
    if (g) {
      S.region = g.dataset.g;
      card();
      frame(1100);
      document.querySelector(`#regs [data-g=${S.region}]`).focus({ preventScroll: true });
    }
    if (b) setPair(S.a, b.dataset.to);
    if (q) setPair(...q.dataset.p.split('-'));
    if (b || q) {
      toStage();
      if (wide.matches) $('det').focus({ preventScroll: true });
    }
  });
  for (const g of ['grid', 'duel', 'airlist', 'ledger', 'story'])
    $(g).addEventListener('click', (e) => {
      const b = e.target.closest('[data-p]');
      if (b) {
        setPair(...b.dataset.p.split('-'));
        toStage(true);
      }
    });
  addEventListener('hashchange', () => {
    const h = S.mode;
    if (readHash()) {
      shut(false);
      const g = S.mode;
      S.mode = h;
      g === h ? update() : setMode(g);
    }
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') S.menu ? shut() : unpick();
  });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.try');
  if (!b) return;
  setPair(...b.dataset.pair.split('-'));
  S.sc = b.dataset.sc;
  S.wxT = performance.now() + 700;
  update();
  matrix();
  toStage(true);
}); // a lesson shows its weather on the map
export function scrub() {
  // drag along the race panel to move the clock by hand; point at a lane to see its line on the map
  const b = $('jbox');
  let drag = false,
    from = null;
  b.tabIndex = 0;
  b.setAttribute('role', 'slider');
  b.setAttribute('aria-label', 'Time since the message was sent');
  b.setAttribute('aria-valuemin', 0);
  b.setAttribute('aria-valuemax', 100);
  const lane = (e) => {
      const y = e.clientY - b.getBoundingClientRect().top;
      return J.lanes.find((l) => y < l.y + l.h) || J.lanes[J.lanes.length - 1];
    },
    look = (k) => {
      k = S.mode === 'trade' && !S.pick ? k : null;
      if (k !== S.look) {
        S.look = k;
        live.dirty = true;
      }
    };
  const say = () => {
      b.setAttribute('aria-valuenow', Math.round(Math.min(1, S.t / live.R.T) * 100));
      b.setAttribute('aria-valuetext', fmt(Math.min(S.t, live.R.T)));
    },
    set = (t) => {
      S.t = Math.max(0, Math.min(live.R.T, t));
      S.freeze = live.hold = S.arr = 0;
      live.R.hand = null;
      if (S.play) {
        S.play = false;
        playBtn();
      }
      say();
    };
  const to = (e) => {
    const l = lane(e),
      f = Math.max(0, Math.min(1, (e.clientX - b.getBoundingClientRect().left - J.L) / (J.end - J.L)));
    look(l.k);
    set(f * (J.deep || !J.even || !l.r ? J.T : l.r.ms));
  };
  b.addEventListener('pointerdown', (e) => {
    if (!J || S.pick || e.button) return;
    from = [e.clientX, e.clientY];
    b.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'touch') {
      drag = true;
      to(e);
    }
  });
  b.addEventListener('pointermove', (e) => {
    if (!J) return;
    if (from && !drag && Math.abs(e.clientX - from[0]) > 6) drag = true;
    if (drag) to(e);
    else if (e.pointerType === 'mouse') look(lane(e).k);
  });
  b.addEventListener('pointerup', (e) => {
    if (from && !drag) to(e);
    from = null;
    drag = false;
    if (e.pointerType === 'touch') look(null);
  });
  b.addEventListener('pointercancel', () => {
    from = null;
    drag = false;
    look(null);
  });
  b.addEventListener('pointerleave', () => {
    if (!drag) look(null);
  });
  b.addEventListener('focus', say);
  b.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (d) {
      e.preventDefault();
      set(Math.min(S.t, live.R.T) + (d * live.R.T) / 100);
    }
  });
}
export function pickCity(id) {
  if (S.mode === 'shock') {
    S.a = id;
    if (S.b === id) S.b = id === 'nyc' ? 'lon' : 'nyc';
    tip(null);
    update();
    return;
  }
  if (!S.pick) {
    S.pick = id;
    tip(null);
    setN('from', id);
    $('to').querySelector('.n').textContent = 'pick a city';
    hint();
    live.dirty = true;
  } else if (id !== S.pick) {
    tip(null);
    setPair(S.pick, id);
  } else unpick();
}
export function unpick() {
  if (!S.pick) return;
  S.pick = null;
  setN('from', S.a);
  setN('to', S.b);
  hint();
  live.dirty = true;
}
export function hint() {
  $('hint').classList.toggle('on', !!S.pick);
  document.body.classList.toggle('picking', !!S.pick);
  $('hint').textContent = S.pick
    ? `From ${city[S.pick].n}. Now ${TAP.toLowerCase()} the other city.`
    : S.mode === 'shock'
      ? `${TAP} any city to send the news from there`
      : S.mode === 'radio'
        ? `${TAP} two cities to see the route`
        : `${TAP} two cities to see the route`;
}
export function playBtn() {
  $('play').innerHTML = ico(S.play ? 'pause' : 'play');
  $('play').setAttribute('aria-label', S.play ? 'Pause' : 'Play');
  $('pace').textContent = 'Speed: ' + { 1: 'normal', 2: 'fast', 0.4: 'slow' }[S.pace];
  slowSay();
}
export function slowSay() {
  if (!live.R.T || S.mode === 'radio') return;
  if (between && live.R.hand) {
    $('slow').textContent = 'between messages';
    return;
  }
  const f = (S.mode === 'trade' ? 6200 : 9500) / S.pace / live.R.T,
    p = 10 ** Math.max(0, Math.floor(Math.log10(f)) - 1);
  $('slow').textContent = `${(Math.round(f / p) * p).toLocaleString('en-GB')} times slower than real time`;
}
