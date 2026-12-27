// Loads the page's own data and functions into Node, so that everything the build writes comes from the same code as the page.
// Usage: import { engine } from './engine.mjs'; const X = engine();   Another source folder: SRC=/path/to/src
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const NAMES = ['DATA', 'EDGES', 'LIVE', 'FACTS', 'SCEN', 'MED', 'C', 'GLASS', 'AIR', 'HUB', 'city', 'at', 'km', 'gc', 'place', 'route', 'straight', 'satStats', 'ordinary', 'noteOf', 'esc', 'num', 'fmt', 'kmf', 'kmq', 'rough', 'pre', 'up', 'tm', 'srcOf', 'srcs', 'ref', 'cites', 'FX', 'allSrc', 'proof', 'timeOf', 'prov', 'rate', 'bwOf', 'mixed', 'byWay', 'path', 'cityName', 'gridRows', 'airRows', 'airOrder', 'airKind', 'airName', 'airRow', 'airFrom', 'AIR_TABS', 'KIND', 'linkRank', 'linkRow', 'linkSay', 'STEPS', 'book', 'apart'];
export function engine(folder = process.env.SRC || path.join(path.dirname(fileURLToPath(import.meta.url)), '../src'), nb = s => s) {
  const read = f => nb(fs.readFileSync(path.join(folder, f), 'utf8')), window = {}, ctx = vm.createContext({ window, document: { createElement: () => ({}) }, console });
  vm.runInContext(read('facts.js'), ctx, { filename: 'facts.js' }); ctx.FACTS = window.FACTS;
  const code = ['data.js', 'links.js', 'earth.js', 'routes.js', 'satms.js', 'sat.js', 'lists.js'].map(read).join('\n'), learn = read('learn.js'), lesson = learn.slice(learn.indexOf('const cash'), learn.indexOf('let stepNow')); // the steps and the order books, without the buttons
  return vm.runInContext(`${code}\n${lesson}\n;({ ${NAMES.join(', ')} })`, ctx, { filename: 'page.js' });
}
