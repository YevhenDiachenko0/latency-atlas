// The network. Every time is ONE WAY in milliseconds. A link without ms is estimated from its drawn length.
// Link fields: a, b ends; m medium (mw microwave, hf shortwave, fib fiber); via [lon, lat] points; ms published time;
// lim 1 = published only as "under X"; hy 1 = fiber route that also needs radio legs; op operator; src source keys; one 1 = works from a to b only; k slack over the drawn path (default: see DETOUR in routes.js, worked out by tools/fit.js).
export const DATA = { cities: [], nodes: {}, edges: [], pairs: {}, src: {}, presets: [] };
