// A small web server for your own computer. Nobody else can reach it: it listens on 127.0.0.1 only.
//   npm run serve                          shows site/, the result of the build
//   node tools/serve.ts [folder] [port]    shows another folder
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

export const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
};

/** The file that an address means, or null. It never leaves the folder, also not over a link in the file system. */
function findFile(folder: string, url: string): string | null {
  try {
    const [address] = url.split(/[?#]/);
    let file = path.join(folder, decodeURIComponent(address));
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    file = fs.realpathSync(file);
    return file.startsWith(folder + path.sep) ? file : null;
  } catch {
    return null;
  }
}

/** Starts the server. Port 0 takes any free port. */
export function serve(folder: string, port: number): Promise<http.Server> {
  const root = fs.realpathSync(folder);
  const server = http.createServer((request, response) => {
    const file = findFile(root, request.url ?? '/');
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });
    fs.createReadStream(file)
      .on('error', () => response.destroy())
      .pipe(response);
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

if (import.meta.main) {
  const [folder = path.join(import.meta.dirname, '../site'), port = '8080'] = process.argv.slice(2);
  const server = await serve(folder, Number(port));
  // A server that listens on a port always has an address of this kind.
  const address = server.address() as AddressInfo;
  console.log(`http://127.0.0.1:${address.port}/`);
}
