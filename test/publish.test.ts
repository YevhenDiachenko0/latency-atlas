// Publishes a small site to a server on this computer that answers like Cloudflare.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { publish } from '../tools/publish.ts';

interface Received {
  request: string;
  key: string | undefined;
  body: string;
}

type Files = Record<string, { hash: string; size: number }>;
interface Manifest {
  manifest: Files;
}

/** What the server asks for after it has seen the list of files: groups of hashes. */
type Choose = (hashes: string[]) => string[][];

/** Publishes three files, `_redirects` and `_headers`, and gives back every request that the server got. `online` is the list of the files that are there already. */
async function run(
  choose: Choose,
  { status = 200, online }: { status?: number; online?: Files[] } = {},
): Promise<{ received: Received[]; result: unknown }> {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  fs.mkdirSync(path.join(folder, 'deck'));
  fs.writeFileSync(path.join(folder, 'index.html'), '<p>7 µs</p>');
  fs.writeFileSync(path.join(folder, 'deck/index.html'), '<p>deck</p>');
  fs.writeFileSync(path.join(folder, 'map.1a2b3c4d.js'), 'draw()');
  fs.writeFileSync(path.join(folder, '_redirects'), '/old / 301\n');
  fs.writeFileSync(path.join(folder, '_headers'), '/map.js\n  X-Test: 1\n');

  const received: Received[] = [];
  let groupsLeft = 0;
  const server = http.createServer(async (request, response) => {
    if (request.url === '/files.json') {
      response.writeHead(online ? 200 : 404).end(JSON.stringify(online));
      return;
    }
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part);
    const body = Buffer.concat(parts).toString();
    received.push({ request: `${request.method} ${request.url}`, key: request.headers.authorization, body });
    let result: unknown = {};
    if (request.url?.endsWith('/assets-upload-session')) {
      const { manifest } = JSON.parse(body) as Manifest;
      const buckets = choose(Object.values(manifest).map(({ hash }) => hash));
      groupsLeft = buckets.length;
      result = { jwt: 'session', buckets };
    } else if (request.url?.includes('/assets/upload')) {
      groupsLeft--;
      if (!groupsLeft) result = { jwt: 'complete' };
    }
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify({ success: true, result }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    return { result: await publish(folder, { id: 'account', token: 'key', site: api, api, spread: 0 }), received };
  } finally {
    server.close();
    fs.rmSync(folder, { recursive: true });
  }
}

test('publishing sends the files that Cloudflare asks for, then puts the version online', async () => {
  const { received, result } = await run(([first, second, ...rest]) => [[first, second], rest]);
  assert.deepEqual(result, { all: 3, sent: 4 });
  assert.deepEqual(
    received.map(({ request, key }) => `${request} ${key}`),
    [
      'POST /accounts/account/workers/scripts/latency-atlas/assets-upload-session Bearer key',
      'POST /accounts/account/workers/assets/upload?base64=true Bearer session',
      'POST /accounts/account/workers/assets/upload?base64=true Bearer session',
      'PUT /accounts/account/workers/scripts/latency-atlas Bearer key',
    ],
  );
  const [session, firstGroup, secondGroup, version] = received.map(({ body }) => body);
  const { manifest } = JSON.parse(session) as Manifest;
  assert.deepEqual(Object.keys(manifest).sort(), [
    '/deck/index.html',
    '/files.json',
    '/index.html',
    '/map.1a2b3c4d.js',
  ]);
  assert.equal(manifest['/index.html'].size, Buffer.byteLength('<p>7 µs</p>'));
  assert.match(manifest['/index.html'].hash, /^[0-9a-f]{32}$/);
  const files = firstGroup + secondGroup;
  assert.ok(files.includes(Buffer.from('<p>7 µs</p>').toString('base64')));
  assert.ok(files.includes('Content-Type: text/html; charset=utf-8'));
  assert.ok(version.includes('"jwt":"complete"'));
  assert.ok(version.includes('"not_found_handling":"404-page"'));
  assert.ok(version.includes(String.raw`"_redirects":"/old / 301\n"`));
  assert.ok(version.includes(String.raw`"_headers":"/map.js\n  X-Test: 1\n"`));
});

test('publishing sends no file that Cloudflare already has', async () => {
  const { received, result } = await run(() => []);
  assert.deepEqual(result, { all: 3, sent: 0 });
  assert.equal(received.length, 2);
  assert.ok(received[1].body.includes('"jwt":"session"'));
});

test('publishing stops at the first error', async () => {
  await assert.rejects(
    run(() => [], { status: 403 }),
    /Cloudflare answers 403/,
  );
});

/** The version that is online before. */
const BEFORE: Files = {
  '/index.html': { hash: 'old page', size: 1 },
  '/map.00000000.js': { hash: 'old map', size: 1 },
};
const versionsOf = (received: Received[]): Files[] =>
  received
    .filter(({ request }) => request.endsWith('assets-upload-session'))
    .map(({ body }) => (JSON.parse(body) as Manifest).manifest);

test('new scripts go online before the pages that need them, and old scripts stay', async () => {
  const { received } = await run((hashes) => [hashes.filter((hash) => !hash.startsWith('old'))], { online: [BEFORE] });
  const [first, second, ...more] = versionsOf(received);
  assert.deepEqual(more, []);
  assert.equal(first['/index.html'].hash, 'old page');
  assert.notEqual(second['/index.html'].hash, 'old page');
  for (const version of [first, second]) {
    assert.ok(version['/map.1a2b3c4d.js']);
    assert.equal(version['/map.00000000.js'].hash, 'old map');
  }
  assert.equal(received.filter(({ request }) => request.startsWith('PUT')).length, 2);
});

test('the new version goes online even if Cloudflare has lost the old files', async () => {
  const { received } = await run((hashes) => [hashes], { online: [BEFORE] });
  const last = versionsOf(received).at(-1);
  assert.ok(last?.['/map.1a2b3c4d.js']);
  assert.equal(last['/map.00000000.js'], undefined);
  assert.equal(received.filter(({ request }) => request.startsWith('PUT')).length, 1);
});
