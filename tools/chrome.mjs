// Opens a page in a Google Chrome window that nobody sees. Used by gif.mjs, stills.mjs and shot.mjs. Needs Google Chrome and Node.js 22 or newer. On Linux it draws without a graphics card, so it's slower.
import { spawn } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path';
const MAC = process.platform === 'darwin', CHROME = process.env.CHROME || (MAC ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
export const nap = ms => new Promise(r => setTimeout(r, ms));
export async function chrome({ w, h, scale = 1, mobile = false }) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-chrome-')), profile = path.join(tmp, 'profile'); // Chrome picks a free port and writes it into its profile
  const app = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', ...(MAC ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']), `--window-size=${w},${h}`, 'about:blank'], { stdio: 'ignore' });
  let ws; for (let i = 0; i < 80 && !ws; i++) { try { const port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0], p = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch { /* not ready yet */ } if (!ws) await nap(150); }
  if (!ws) { app.kill(); throw Error('Google Chrome did not start'); }
  await new Promise(r => { ws.onopen = r; }); let id = 0; const wait = {}, seen = []; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait[m.id]?.(m.result ?? m.error); delete wait[m.id]; } else for (const f of seen) f(m); };
  const send = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const js = async code => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
  for (const d of ['Page', 'Runtime', 'Network', 'Log']) await send(d + '.enable'); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile });
  return { tmp, send, js, on: f => seen.push(f), shot: async (file, o = {}) => fs.writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...o })).data, 'base64')), close: async () => { ws.close(); app.kill(); await nap(300); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } };
}
