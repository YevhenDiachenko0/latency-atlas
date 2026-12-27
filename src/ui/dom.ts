// The page: camera moves, map drawing, journey cross-sections, detail card, shockwave mode.
export const $ = (id) => document.getElementById(id);
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const keep = (k, v) => {
  try {
    if (v === undefined) return localStorage.getItem('atlas-' + k);
    localStorage.setItem('atlas-' + k, v);
  } catch {
    return null;
  }
};
export const wide = matchMedia('(min-width:1061px)');
