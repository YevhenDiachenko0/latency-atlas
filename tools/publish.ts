// Uploads site/ to Cloudflare, which serves it at the public address. GitHub runs this after every merge.
//   CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… node tools/publish.ts [folder]
// It needs nothing but Node.js, so no package of somebody else runs next to the key.
// Cloudflare describes the three steps at https://developers.cloudflare.com/workers/static-assets/direct-upload/
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { TYPES } from './serve.ts';

/** The site has this name in the Cloudflare dashboard, under Workers. */
const WORKER = 'latency-atlas';
const API = 'https://api.cloudflare.com/client/v4';
/** Cloudflare reads these files as settings and doesn't serve them. */
const SETTINGS = ['_redirects', '_headers'];

interface Asset {
  /** Its address on the site: /map.js. */
  address: string;
  bytes: Buffer;
  type: string;
  /** Cloudflare keeps a file under its hash and asks only for those that it doesn't have. */
  hash: string;
}

interface Account {
  id: string;
  token: string;
  /** Another address of the API, for the test. */
  api?: string;
}

/** Permission for the next step. */
interface Ticket {
  jwt?: string;
}

function readAsset(folder: string, file: string): Asset {
  const bytes = fs.readFileSync(path.join(folder, file));
  const type = TYPES[path.extname(file)];
  if (!type) throw new Error(`Add the kind of ${file} to TYPES in tools/serve.ts.`);
  const hash = crypto.createHash('sha256').update(type).update('\n').update(bytes).digest('hex').slice(0, 32);
  return { address: `/${file.split(path.sep).join('/')}`, bytes, type, hash };
}

function readAssets(folder: string): Asset[] {
  return fs
    .readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => !SETTINGS.includes(file) && fs.statSync(path.join(folder, file)).isFile())
    .map((file) => readAsset(folder, file));
}

/** Sends one request and gives back the result in the answer. */
async function send<T>(url: string, token: string, method: string, body: string | FormData): Promise<T> {
  const headers: Record<string, string> = { authorization: `Bearer ${token}` };
  if (typeof body === 'string') headers['content-type'] = 'application/json';
  const response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(120_000) });
  const text = await response.text();
  if (!response.ok) throw new Error(`Cloudflare answers ${response.status}: ${text.slice(0, 1000)}`);
  return JSON.parse(text).result;
}

/** Publishes a folder. The old version stays online until the last step, so a failure changes nothing. */
export async function publish(
  folder: string,
  { id, token, api = API }: Account,
): Promise<{ all: number; sent: number }> {
  const assets = readAssets(folder);
  const byHash = new Map(assets.map((asset) => [asset.hash, asset]));
  const worker = `${api}/accounts/${id}/workers/scripts/${WORKER}`;

  // 1. Tell Cloudflare what the site consists of. It answers with the files that it wants, in groups.
  const manifest = Object.fromEntries(
    assets.map(({ address, bytes, hash }) => [address, { hash, size: bytes.length }]),
  );
  const session = await send<Ticket & { buckets?: string[][] }>(
    `${worker}/assets-upload-session`,
    token,
    'POST',
    JSON.stringify({ manifest }),
  );
  const groups = (session.buckets ?? []).filter((group) => group.length);

  // 2. Send these files. The answer to the last group has the permission for step 3.
  let permission = groups.length ? undefined : session.jwt;
  for (const group of groups) {
    const form = new FormData();
    for (const hash of group) {
      const asset = byHash.get(hash);
      if (!asset) throw new Error(`Cloudflare asks for an unknown file: ${hash}`);
      form.append(hash, new File([asset.bytes.toString('base64')], hash, { type: asset.type }));
    }
    const answer = await send<Ticket | null>(
      `${api}/accounts/${id}/workers/assets/upload?base64=true`,
      session.jwt ?? '',
      'POST',
      form,
    );
    permission = answer?.jwt ?? permission;
  }
  if (!permission) throw new Error('Cloudflare did not confirm the upload.');

  // 3. Put the new version online.
  const settings = SETTINGS.filter((file) => fs.existsSync(path.join(folder, file)));
  const metadata = {
    assets: {
      jwt: permission,
      config: {
        not_found_handling: '404-page',
        ...Object.fromEntries(settings.map((file) => [file, fs.readFileSync(path.join(folder, file), 'utf8')])),
      },
    },
    compatibility_date: '2026-12-27',
  };
  const form = new FormData();
  form.append('metadata', JSON.stringify(metadata));
  await send(worker, token, 'PUT', form);
  return { all: assets.length, sent: groups.flat().length };
}

if (import.meta.main) {
  const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token } = process.env;
  if (!id || !token) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.');
  const { all, sent } = await publish(process.argv[2] ?? path.join(import.meta.dirname, '../site'), { id, token });
  console.log(`Published ${all} files, ${sent} of them new or changed.`);
}
