// Uploads site/ to Cloudflare, which serves it at the public address. GitHub runs this after every merge.
//   SITE=https://… CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… node tools/publish.ts [folder]
// It needs nothing but Node.js, so no package of somebody else runs next to the key.
// Cloudflare describes the three steps at https://developers.cloudflare.com/workers/static-assets/direct-upload/
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as nap } from 'node:timers/promises';
import { TYPES } from './serve.ts';

/** The site has this name in the Cloudflare dashboard, under Workers. */
const WORKER = 'latency-atlas';
const API = 'https://api.cloudflare.com/client/v4';
/** Cloudflare reads these files as settings and doesn't serve them. */
const SETTINGS = ['_redirects', '_headers'];

/** The list of the published files, for the next time. */
const LIST = '/files.json';
/** So many versions keep their scripts and pictures online, for pages that somebody opened earlier. */
const KEEP = 20;
/** Longest time until all of Cloudflare's computers have a new version, in ms. In our check it took up to 40 seconds. */
const SPREAD = 60_000;

interface Asset {
  bytes: Buffer;
  type: string;
}
/** What Cloudflare wants to know about a file. It keeps files under their hash and asks only for those that it doesn't have. */
interface Entry {
  hash: string;
  size: number;
}
/** The files of a version by their address on the site, such as /map.1a2b3c4d.js. */
type Manifest = Record<string, Entry>;

interface Account {
  id: string;
  token: string;
  /** The public address. Its list names the files that are online now. */
  site?: string;
  /** Another address of the API and another waiting time, for the test. */
  api?: string;
  spread?: number;
}

/** Permission for the next step. */
interface Ticket {
  jwt?: string;
}

/** The files that this computer has, by hash. */
type Assets = Map<string, Asset>;

function addAsset(assets: Assets, address: string, bytes: Buffer): Entry {
  const type = TYPES[path.extname(address)];
  if (!type) throw new Error(`Add the kind of ${address} to TYPES in tools/serve.ts.`);
  const hash = crypto.createHash('sha256').update(type).update('\n').update(bytes).digest('hex').slice(0, 32);
  assets.set(hash, { bytes, type });
  return { hash, size: bytes.length };
}

function readFolder(folder: string, assets: Assets): Manifest {
  const files = fs
    .readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => !SETTINGS.includes(file) && fs.statSync(path.join(folder, file)).isFile());
  return Object.fromEntries(
    files.map((file) => {
      const address = `/${file.split(path.sep).join('/')}`;
      return [address, addAsset(assets, address, fs.readFileSync(path.join(folder, file)))];
    }),
  );
}

/** Only the files with a hash in their name. They never change, so they can stay beside those of other versions. */
const lasting = (manifest: Manifest): Manifest =>
  Object.fromEntries(Object.entries(manifest).filter(([address]) => /\.[0-9a-f]{8}\.\w+$/.test(address)));

/** The versions that are online now, the newest first. Nothing if the site has no list yet. */
async function readVersions(site?: string): Promise<Manifest[]> {
  if (!site) return [];
  const response = await fetch(site + LIST, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!response?.ok) return [];
  return response.json(); // this script has written it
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

/** Where the files go, and the settings of the site. */
interface Target {
  account: string;
  token: string;
  settings: Record<string, string>;
  assets: Assets;
}

/** Puts a version online and says how many files it had to send. The old version stays until the last step, so a failure changes nothing. Null if Cloudflare asks for a file that this computer doesn't have. */
async function putOnline(manifest: Manifest, { account, token, settings, assets }: Target): Promise<number | null> {
  const worker = `${account}/workers/scripts/${WORKER}`;

  // 1. Tell Cloudflare what the site consists of. It answers with the files that it wants, in groups.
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
      const asset = assets.get(hash);
      if (!asset) return null;
      form.append(hash, new File([asset.bytes.toString('base64')], hash, { type: asset.type }));
    }
    const upload = `${account}/workers/assets/upload?base64=true`;
    const answer = await send<Ticket | null>(upload, session.jwt ?? '', 'POST', form);
    permission = answer?.jwt ?? permission;
  }
  if (!permission) throw new Error('Cloudflare did not confirm the upload.');

  // 3. Put the new version online.
  const metadata = {
    assets: { jwt: permission, config: { not_found_handling: '404-page', ...settings } },
    compatibility_date: '2026-12-27',
  };
  const form = new FormData();
  form.append('metadata', JSON.stringify(metadata));
  await send(worker, token, 'PUT', form);
  return groups.flat().length;
}

/**
 * Publishes a folder. For a moment some of Cloudflare's computers have the new version and others the old one, and a page could ask for a script that isn't there.
 * So the new scripts and pictures go online first, beside the old pages. The new pages follow when all computers have them.
 */
export async function publish(
  folder: string,
  { id, token, site, api = API, spread = SPREAD }: Account,
): Promise<{ all: number; sent: number }> {
  const assets: Assets = new Map();
  const fresh = readFolder(folder, assets);
  const files = SETTINGS.filter((file) => fs.existsSync(path.join(folder, file)));
  const settings = Object.fromEntries(files.map((file) => [file, fs.readFileSync(path.join(folder, file), 'utf8')]));
  const target = { account: `${api}/accounts/${id}`, token, settings, assets };

  const versions = await readVersions(site);
  const [current] = versions;
  let sent = 0;
  if (current && Object.keys(lasting(fresh)).some((address) => !current[address])) {
    const list = addAsset(assets, LIST, Buffer.from(JSON.stringify(versions)));
    const first = await putOnline({ ...lasting(fresh), ...current, [LIST]: list }, target);
    if (first !== null) {
      sent = first;
      await nap(spread);
    }
  }
  const kept = [fresh, ...versions].slice(0, KEEP);
  const list = addAsset(assets, LIST, Buffer.from(JSON.stringify(kept)));
  const older: Manifest = Object.assign({}, ...kept.map(lasting));
  const second =
    (await putOnline({ ...older, ...fresh, [LIST]: list }, target)) ??
    // Cloudflare has lost an old file. Then only the new version goes online.
    (await putOnline({ ...fresh, [LIST]: addAsset(assets, LIST, Buffer.from(JSON.stringify([fresh]))) }, target));
  if (second === null) throw new Error('Cloudflare asks for a file that nobody knows.');
  return { all: Object.keys(fresh).length, sent: sent + second };
}

if (import.meta.main) {
  const { CLOUDFLARE_ACCOUNT_ID: id, CLOUDFLARE_API_TOKEN: token, SITE: site } = process.env;
  if (!id || !token) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.');
  const { all, sent } = await publish(process.argv[2] ?? path.join(import.meta.dirname, '../site'), {
    id,
    token,
    site,
  });
  console.log(`Published ${all} files, ${sent} of them new or changed.`);
}
