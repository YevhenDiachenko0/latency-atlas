import { facts } from '../data/facts.ts';
import { DATA } from '../data/index.ts';
import { relief } from '../map/earth.ts';
import { AIR, C, gc, km } from '../model/geometry.ts';
import { adj, at, city, MED, noteOf, ordinary, place, route, SCEN, works } from '../model/routes.ts';
import { esc, fmt, HY, ico, kmf, MI, num, pre, rough, tm, up } from '../text/format.ts';
import { bits, byWay, cityName, lead, mixed, path, prov, rate } from '../text/links.ts';
import { cites, srcs } from '../text/sources.ts';
import { airRows } from '../text/tables.ts';
import { $ } from './dom.ts';
import { live, S } from './state.ts';
import { wx } from './update.ts';

// ---------- card
const bar = (r, T) =>
  r.legs.map((l) => `<i style="width:${(l.ms / T) * 100}%;background:${l.E.hy ? HY : MED[l.m].c}"></i>`).join('');
const nyDst = () => {
  const f = (z) =>
    +new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', hour12: false }).format(new Date()) % 24;
  return (f('UTC') - f('America/New_York') + 24) % 24 === 4;
};
export function clock(c) {
  // is the market open by its usual timetable? Holidays are not known here
  const on =
      c.dst && nyDst()
        ? c.dst
        : [c.open, c.next && new Date().toISOString().slice(0, 10) >= c.next[0] ? c.next[1] : c.close],
    days = c.days || 'Mon Tue Wed Thu Fri',
    L = c.lunch,
    ses =
      c.ses ||
      (c.open
        ? L
          ? [
              [days, on[0], L[0]],
              [days, L[1], on[1]],
            ]
          : [[days, ...on]]
        : []);
  let now = '',
    open = false;
  try {
    const p = Object.fromEntries(
        new Intl.DateTimeFormat('en-GB', {
          timeZone: c.tz,
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })
          .formatToParts(new Date())
          .map((q) => [q.type, q.value]),
      ),
      t = p.hour + ':' + p.minute;
    now = `${p.weekday} ${t}`;
    open = ses.some(([d, a, b]) => d.includes(p.weekday) && t >= a && t < b);
  } catch {
    /* no time zone data: the hours are shown without the clock */
  }
  return {
    now,
    open,
    says:
      c.says ||
      (c.days ? 'Sunday to Thursday ' : '') +
        (L ? `${on[0]} to ${L[0]} and ${L[1]} to ${on[1]}` : `${on[0]} to ${on[1]}`),
    has: ses.length > 0,
  };
}
function endBlock(id) {
  const c = city[id],
    t = clock(c),
    li = (h, v) => (v && v.length ? `<dt>${h}</dt><dd>${v.map(esc).join(', ')}</dd>` : ''),
    src = facts()?.city[id];
  return `<section class="end"><h4>${esc(c.n)}</h4><p class="clk">${esc(t.now)} local time${t.has ? `. ${esc(c.mk)}: ${t.open ? '<b>open now</b>' : 'closed now'}. Hours: ${esc(t.says)}.` : ''}${c.more ? ' ' + esc(c.more) : ''}</p>${c.dc?.length ? '<p class="dt">Exchanges and their data centers</p>' : ''}${(c.dc || []).map((d) => `<div class="dc">${ico('rack')}<div><b>${esc(d[0])}</b><span>${esc(d[1])}</span></div></div>`).join('')}<dl>${li('Some firms with an office here', c.firms)}</dl>${src ? `<details class="csrc"><summary>Sources for ${esc(c.n)}</summary>${src.map(([h, ids]) => `<p><b>${esc(h)}</b> ${cites(ids)}</p>`).join('')}</details>` : ''}</section>`;
}
export const ICO = { clear: 'sun', rain: 'rain', storm: 'flare', both: 'both' };
const SHORT = { clear: 'Clear sky', rain: 'Heavy rain', storm: 'Solar storm', both: 'Both at once' };
const ways = (all) =>
  `<fieldset class="scen"><legend>Weather</legend>${all}<p>${S.mode === 'trade' && !live.R.clear.air ? 'Weather doesn’t disturb the light in a cable.' : 'Worst case: rain blocks every tower, and a solar storm blocks all shortwave.'}</p></fieldset>`;
export function why(short) {
  // what the chosen weather does to this pair
  const c = live.R.clear,
    b = live.R.best,
    w = S.sc,
    far = route(S.b, S.a, 'clear'),
    back = `${esc(city[S.b].n)} to ${esc(city[S.a].n)}`;
  if (!S.air)
    return `Radio is off, so only cables are left.${short ? ' Weather doesn’t disturb the light inside them.' : ''}`;
  if (w === 'clear') return '';
  const ab = `${esc(city[S.a].n)} to ${esc(city[S.b].n)}`;
  const slow = (p, q) => {
    const d = q.ms - p.ms,
      n = q.ms < 9.995 ? 2 : 1,
      say = (v) => (q.ms < 0.995 ? fmt(v) : v.toFixed(n) + ' ms');
    return rough(p) || rough(q) || q.lim
      ? (q.lim && !rough(q) && !p.lim ? 'up to ' : 'about ') + say(d)
      : p.lim
        ? 'at least ' + say(Math.floor(d * 10 ** n + 1e-6) / 10 ** n)
        : say(d);
  }; // the first time may be an upper limit: then the loss is at least this
  const other = !works({ m: 'hf' }, SCEN[w]) && far.legs.some((l) => l.m === 'hf') ? route(S.b, S.a, w) : null,
    turn = other && other.ms - far.ms > 0.05 ? ` From ${back} the message now takes ${slow(far, other)} longer.` : '';
  if (!live.R.dead) {
    if (w === 'rain')
      return c.legs.some((l) => l.m === 'hf')
        ? 'Nothing changes. Shortwave passes through rain, because its waves are far longer than a raindrop.'
        : short
          ? 'Nothing changes. Rain doesn’t disturb the light in a cable.'
          : '';
    return turn
      ? short
        ? `No change. We know of no working shortwave link from ${ab}. The return trip now takes ${slow(far, other)} longer.`
        : `Nothing changes. We know of no working shortwave link from ${ab}.${turn}`
      : c.air
        ? 'Nothing changes. A solar storm blocks shortwave, and this route uses none.'
        : short
          ? 'Nothing changes. Weather doesn’t disturb the light in a cable.'
          : '';
  }
  const mw = !SCEN[w].mw && c.legs.some((l) => l.m === 'mw' || l.E.hy),
    hf = !SCEN[w].hf && c.legs.some((l) => l.m === 'hf'),
    thru = !hf && b.legs.some((l) => l.m === 'hf'),
    d = b.ms - c.ms,
    sure = c.legs.some((l) => l.m === 'mw' || l.E.hy === 1),
    s = d < 0.05 ? 'almost as fast as before' : `${slow(c, b)} slower`,
    say =
      mw && hf
        ? 'Rain blocks the towers and the storm blocks shortwave'
        : mw
          ? thru
            ? 'Rain blocks the towers, but shortwave gets through'
            : sure
              ? 'Heavy rain blocks the towers'
              : 'This line probably uses towers, and heavy rain blocks them'
          : 'The solar storm blocks shortwave',
    first = short ? say : `<a href="#weather">${say}</a>`;
  return short
    ? `${first}. ${b.air ? (thru ? 'The message is' : 'A mix of radio and cable is') : 'Cable is'} ${d < 0.05 ? 'almost as fast' : s}.`
    : `${first}. The message now goes ${path(b)}, ${s}.`;
}
const detBtn = () =>
  `<button type="button" id="det" aria-expanded="${S.det}">${S.det ? 'Show less' : S.mode === 'shock' ? 'All arrival times' : S.mode === 'radio' ? 'All links and times' : 'Details and sources'}</button>`;
function narrow(r) {
  // a chain can carry no more than its narrowest link
  const l = r.legs
    .map((l) => [bits(l.E), l])
    .filter((q) => q[0])
    .sort((p, q) => p[0] - q[0])[0];
  if (!l || r.legs.some((q) => !bits(q.E) && (q.m !== 'fib' || q.E.hy || (l[1].m === 'fib' && !l[1].E.hy)))) return '';
  if (r.legs.length < 2) return '';
  return `<p class="q nar">The link with the lowest bandwidth limits the whole route: ${esc(cityName(l[1].from))} to ${esc(cityName(l[1].to))}, ${rate(l[1].E)}.</p>`;
}
function hours() {
  // a shortwave link that is open for only a part of the day
  const l = live.R.best.legs.find((l) => l.E.hrs);
  if (!l) return '';
  const r = route(S.a, S.b, S.sc === 'rain' ? 'both' : 'storm');
  return ` The shortwave link runs only part of the day, about ${l.E.hrs} hours in its operator’s example. At other times the message needs ${tm(r)}.`;
}
export function card() {
  $('wx').innerHTML = Object.keys(SCEN)
    .map((k) => {
      const r = S.mode === 'trade' ? route(S.a, S.b, S.air ? k : 'both') : null;
      return `<button type="button" data-k="${k}" aria-pressed="${k === S.sc}"><span>${ico(ICO[k])}${{ clear: 'Clear', rain: 'Rain', storm: 'Solar storm', both: 'Both' }[k]}</span>${r ? `<b>${{ about: '~', under: '&lt;' }[pre(r).trim()] || ''}${num(up(r)).join(' ')}</b>` : ''}</button>`;
    })
    .join('');
  $('card').classList.toggle('open', S.det);
  if (S.mode === 'shock') return shockCard();
  if (S.mode === 'radio') return radioCard();
  const all = Object.keys(SCEN).map((k) => [k, route(S.a, S.b, S.air ? k : 'both')]),
    T = Math.max(...all.map((q) => q[1].ms)),
    best = live.R.best,
    note = noteOf(S.a, S.b),
    net = ordinary(S.a, S.b),
    [n, u] = num(up(best)),
    save = live.R.glass.ms - best.ms,
    rv = route(S.b, S.a, wx()),
    trip = { ms: best.ms + rv.ms, est: rough(best) || rough(rv), lim: best.lim || rv.lim },
    dream = ideal(S.a, S.b);
  const cap = (t) => t[0].toUpperCase() + t.slice(1),
    way = cap(byWay(best)),
    w = why(); // under the number: what carries it and how far ahead, always about two lines, so that the weather rows below stay where they are
  const by = `${best.legs.some((l) => l.E.hy) ? way : way.replace(/microwave|shortwave|cable/gi, (k) => `<b class="${{ m: 'mw', s: 'hf', c: 'fib' }[k[0].toLowerCase()]}">${k}</b>`)}${best.air ? `, ${lead(best, live.R.glass, save).replace(/ (?=[mµ]s$)/, '&nbsp;')} faster than the best cable` : ' only'}.`;
  const more = [
    w || (best.air && best.legs.length > 1 ? `${cap(path(best))}.` : ''),
    !w && best.air && best.legs.some((l) => l.m !== 'fib')
      ? `Light in glass fiber is <a href="#media">a third slower than radio</a>${live.R.glass.len > best.len ? ', and the cable takes a longer path' : ''}.`
      : '',
    hours().trim(),
    S.sc === 'clear' && [S.a, S.b].includes('lax') && !['sfo', 'sea'].includes(S.a) && !['sfo', 'sea'].includes(S.b)
      ? 'We found no radio link for sale from California.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  $('card').innerHTML = `
  <div class="lead"><p class="big">${pre(best) ? `<i>${pre(best).trim()}</i> ` : ''}<b>${n}</b> ${u} one way</p><p class="by">${by}</p></div>
  ${ways(`${all.map(([k, r]) => `<label class="row"><input type="radio" name="sc" id="sc-${k}" value="${k}" ${k === S.sc ? 'checked' : ''}>${ico(ICO[k])}<span>${SHORT[k]}</span><b>${tm(r)}</b><em>${bar(r, T)}</em></label>`).join('')}`)}
  <div class="lead say">${more ? `<p>${more}</p>` : ''}<p>Light needs about ${fmt(live.R.light.ms)} for the shortest path of ${kmf(live.R.light.len)} km, and no signal can be faster. The message covers this distance at ${pre(best) === 'under ' ? 'over ' : pre(best)}${Math[pre(best) === 'under ' ? 'floor' : 'round']((live.R.light.ms / best.ms) * 100)}% of light speed.${live.R.sat && live.R.sat.ms < best.ms ? ` <span class="s">In <a href="#space">our simulation</a>, laser satellites need ${fmt(live.R.sat.ms)}, without the delay of real equipment.</span>` : ''}${live.R.sat && live.R.sat.ms > live.R.light.ms * 1.4 ? ` <span class="s">${live.R.light.len < 2500 ? 'On a route this short, a satellite signal spends much of its time going up 550 km and coming back down.' : 'The shortest path crosses the far north, where none of the simulated satellites flies, so a satellite signal takes a long detour.'}</span>` : ''}</p></div>
  <div class="deep"><h2 class="sr">Route details</h2><h3 tabindex="-1">Route</h3><ol class="legs">${best.legs
    .map((l) => {
      const E = l.E,
        t = E.towers;
      return `<li>${ico(MI[l.m], MED[l.m].c)}<div><b>${esc(place(l.from))} to ${esc(place(l.to))}</b>${E.op ? `<p>${esc(E.op)}</p>` : ''}${E.hy ? `<p class="q">${mixed(E)}.</p>` : l.m === 'fib' ? '' : `<p class="q">${MED[l.m].n}, ${kmf(l.len)} km${t ? `, about ${t} towers` : ''}.</p>`}</div><b class="t">${pre(E)}${fmt(l.ms)}</b>${prov(E, 1)}</li>`;
    })
    .join(
      '',
    )}</ol>${best.legs.length > 1 ? `<p class="total"><span>${best.legs.map((l) => (l.ms < 0.995 ? l.ms.toFixed(2) : fmt(l.ms).replace(' ms', ''))).join(' + ')} =</span> <b>${tm(best)}</b></p>` : ''}${narrow(best)}
  <p class="note">${rough(best) ? (best.est ? '“About” means that the time is at least partly calculated, rough or measured on an ordinary network. ' : '“About” means that we added up the times of several links. ') : ''}${best.legs.length > 1 ? 'The steps are rounded, so they may not add up exactly. ' : ''}There and back takes ${tm(trip)}.${note ? ` ${esc(note[0])} ${srcs(note[1])}` : ''}</p>
  <h3>Alternatives</h3><ul class="alt">
    ${best.air ? `<li>${ico('cable', MED.fib.c)}<span>Best cable route</span><b>${tm(live.R.glass)}</b></li>` : ''}
    ${dream ? `<li>${ico(dream.k === 'mw' ? 'tower' : 'wave', MED[dream.k].c)}<span>${dream.say}</span><b>about ${fmt(dream.ms)}</b></li>` : ''}
    ${live.R.sat ? `<li>${ico('sat', MED.sat.c)}<span>Laser satellites (simulated), travel time only: ${fmt(live.R.sat.lo)} to ${fmt(live.R.sat.hi)} as they move.</span><b>${fmt(live.R.sat.ms)}</b></li>` : ''}
    <li>${ico('hollow', '#8fd3ff')}<span>The same cable route in hollow-core fiber, in theory.</span><b>${fmt(live.R.glass.len / (C * 0.997))}</b></li>
    ${net ? `<li>${ico('web')}<span>An ordinary network, measured. ${net[2] ? esc(net[2]) + '. ' : ''}${srcs(net[1])}</span><b>${fmt(net[0] / 2)}</b></li>` : ''}</ul>
  <h3>Cities</h3>${((q) => (q ? `<p class="clk">The company Equinix runs data centers such as ${q[1]}.</p>` : ''))(/Equinix ([A-Z]+\d+)/.exec([S.a, S.b].map((k) => city[k].dc)))}<div class="ends">${endBlock(S.a)}${endBlock(S.b)}</div></div>${detBtn()}`;
}
const dreams = {};
export function ideal(a, b) {
  // the best a radio link could do where none works today, and what is known about one
  const key = a + b;
  if (key in dreams) return dreams[key];
  if (!relief.c) return null;
  const d = km(at(a), at(b)),
    same = (m) => (adj[a] || []).some(([v, E]) => v === b && E.m === m),
    known = (m, st) =>
      (DATA.air || []).find(
        (q) =>
          q.k === m &&
          st.includes(q.st || 'live') &&
          ((q.a === a && q.b === b) ||
            (q.a === b && q.b === a && !(m === 'hf' && q.st === 'planned')) ||
            q.name === `${city[a].n} to ${city[b].n}` ||
            q.name === `${city[b].n} to ${city[a].n}`),
      );
  let gap = 0,
    run = 0;
  const g = gc(at(a), at(b), Math.ceil(d / 8));
  for (const p of g) {
    run = relief.land(...p) ? 0 : run + d / g.length;
    gap = Math.max(gap, run);
  }
  if (gap < 90) {
    if (same('mw')) return (dreams[key] = null);
    const o = known('mw', ['gone']),
      x = known('mw', ['never']),
      n = known('mw', ['seen']);
    return (dreams[key] = {
      k: 'mw',
      ms: (d * 1.015) / AIR,
      say:
        'A straight line of towers, in theory. ' +
        (o
          ? o.say || 'A real line worked here once, but its operator no longer lists it.'
          : x
            ? 'One was announced, but we didn’t find it in service.'
            : n
              ? 'A tower owner says it helped build one, but names no operator.'
              : 'We found no public record of a complete line.'),
    });
  }
  if (d <= 1500 || same('hf')) return (dreams[key] = null);
  const p = known('hf', ['planned']),
    w = (adj[b] || []).some(([v, E]) => v === a && E.m === 'hf');
  return (dreams[key] = {
    k: 'hf',
    ms: (d * 1.044) / AIR,
    say:
      'A direct shortwave link, in theory. ' +
      (p
        ? `The operator Raft lists one as planned, ${p.t}. `
        : w
          ? 'We found one only in the other direction. '
          : 'We found none. ') +
      'Real links need several milliseconds more.',
  });
}
function shockCard() {
  const T = live.R.T,
    last = live.R.hits[live.R.hits.length - 1],
    half = live.R.hits[Math.ceil(live.R.hits.length / 2) - 1];
  $('card').innerHTML =
    `<div class="lead"><p class="big dup">${pre(last.r) ? `<i>${pre(last.r).trim()}</i> ` : ''}<b>${num(up(last.r))[0]}</b> ms</p><p class="dup">until news from ${esc(city[S.a].n)} reaches the last of ${live.R.hits.length} cities, ${esc(city[last.id].n)}. It reaches half of them ${half.r.lim ? 'in under' : rough(half.r) ? 'in about' : 'in'} ${num(up(half.r)).join(' ')}.</p><p>The white ring shows how far light has traveled. A city lights up when the news arrives: <b class="mw">by towers</b>, <b class="hf">by shortwave</b> or <b class="fib">by cable</b>.</p></div>
  ${ways(
    Object.keys(SCEN)
      .map(
        (k) =>
          `<label class="row"><input type="radio" name="sc" id="sc-${k}" value="${k}" ${k === S.sc ? 'checked' : ''}>${ico(ICO[k])}<span>${SHORT[k]}</span></label>`,
      )
      .join(''),
  ).replace('"scen"', '"scen mini"')}
  <div class="deep"><h3>Arrival times</h3><ol class="rank">${live.R.hits.map((h) => `<li><button type="button" data-to="${h.id}"><span>${esc(city[h.id].n)}</span><b>${tm(h.r)}</b><em>${bar(h.r, T)}</em></button></li>`).join('')}</ol></div>${detBtn()}`;
}
function radioCard() {
  const G = [
      ['mw', 'Microwave towers', 'tower'],
      ['hf', 'Shortwave radio', 'wave'],
      ['hy', 'Radio and cable', 'cable'],
    ],
    kind = (r) => (r.legs[0].E.hy ? 'hy' : r.legs[0].m),
    ok = (r) => works(r.legs[0].E, SCEN[S.sc]),
    seen = {},
    list = live.R.air.filter((r) => {
      const E = r.legs[0].E,
        k = E.a + E.b + kind(r);
      return !seen[k] && (seen[k] = 1);
    }),
    up1 = list.filter(ok).length;
  $('card').innerHTML =
    `<div class="lead"><p class="big"><b>${up1}</b> radio links${up1 < list.length ? ' still work' : ''}</p><p>${up1 < list.length ? `${list.length - up1} of ${list.length} are blocked in this weather.` : `<span class="dup">Operators sell or announced these links.</span> <a href="#air">The list below</a> has ${airRows().filter((q) => q.st === 'live' && q.k !== 'none').length}, including rival lines and short links. Private links are rarely announced.`}</p></div>
  <div class="seg" id="regs" role="group" aria-label="Part of the world">${Object.entries({
    world: 'World',
    us: 'North America',
    eu: 'Europe',
    asia: 'Asia',
  })
    .map(([k, n]) => `<button type="button" data-g="${k}" aria-pressed="${k === S.region}">${n}</button>`)
    .join('')}</div>
  <ul class="kinds">${G.map(([k, n, i]) => `<li>${ico(i, MED[k === 'hy' ? 'fib' : k].c)}<span>${n}<i style="background:${k === 'hy' ? HY : MED[k].c}"></i></span><b>${list.filter((r) => kind(r) === k && ok(r)).length}</b></li>`).join('')}</ul>
  ${ways(
    Object.keys(SCEN)
      .map(
        (k) =>
          `<label class="row"><input type="radio" name="sc" id="sc-${k}" value="${k}" ${k === S.sc ? 'checked' : ''}>${ico(ICO[k])}<span>${SHORT[k]}</span></label>`,
      )
      .join(''),
  ).replace('"scen"', '"scen mini"')}
  <div class="deep">${G.map(
    ([k, n]) =>
      `<h3>${n}</h3><ol class="rank air">${list
        .filter((r) => kind(r) === k)
        .sort((p, q) => p.ms - q.ms)
        .map((r) => {
          const E = r.legs[0].E;
          return `<li><button type="button" data-p="${E.a}-${E.b}" ${ok(r) ? '' : 'class="off"'}><span>${esc(city[E.a].n)} to ${esc(city[E.b].n)}</span><b>${tm(E)}</b></button></li>`;
        })
        .join('')}</ol>`,
  ).join(
    '',
  )}<p class="note"><a href="#air">The full list</a> also has test stations, planned links and links that are gone.</p></div>${detBtn()}`;
}
