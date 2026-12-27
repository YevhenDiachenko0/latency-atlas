// This becomes the script geo.js: borders, rivers and coasts for the map. They are large, so they load after it.
import coasts from '../data/coast.json' with { type: 'json' };
import lines from '../data/geo.json' with { type: 'json' };

window.GEO = { ...lines, c: coasts };
