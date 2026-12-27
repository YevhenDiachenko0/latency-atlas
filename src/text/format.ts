// Turns links into words and rows: times with their label, sources, calculations, and the rows of the three lists.
// The page draws with these functions, and the build uses the same ones to write the lists and the extra pages, so both always agree.
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const num = (ms) => {
  ms += 1e-7;
  return ms < 0.995 ? [Math.round(ms * 1000).toString(), 'µs'] : [ms < 9.995 ? ms.toFixed(2) : ms.toFixed(1), 'ms'];
};
export const fmt = (ms) => num(ms).join(' ');
export const kmf = (d) => (d < 10 ? d.toFixed(1) : Math.round(d).toLocaleString('en-GB'));
export const rough = (r) => r.est || r.qt || r.ord || r.sum;
export const pre = (r) => (rough(r) ? 'about ' : r.lim ? 'under ' : '');
export const up = (r) => {
  const d = r.ms < 0.995 ? 1000 : r.ms < 9.995 ? 100 : 10;
  return r.lim && !rough(r) ? Math.ceil(r.ms * d - 1e-4) / d : r.ms;
};
export const tm = (r) => pre(r) + fmt(up(r));
export const HY = 'repeating-linear-gradient(90deg,#8fd3ff 0 9px,#ff5c8a 9px 14px)';
export const ico = (id, c) =>
  `<svg class="i" style="color:${c || 'currentColor'}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
export const MI = { mw: 'tower', hf: 'wave', fib: 'cable', sat: 'sat', light: 'ray' };
export const kmq = (d) => (d < 1000 ? String(+d.toFixed(1)) : kmf(d)); // short lengths with one decimal, so that the printed sum gives the printed time
export const month = (d) => {
  const m = /^(\d{4})-(\d\d)/.exec(d || '');
  return m
    ? [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
      ][+m[2] - 1] +
        ' ' +
        m[1]
    : d || '';
};
