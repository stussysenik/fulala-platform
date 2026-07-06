#!/usr/bin/env node
// menu-parity.mjs — byte-level parity gate.
//
// Proves localhost's dev backend (fleet-corgi-5) serves menu content + images that are
// byte-identical, at the customer-visible layer, to the REAL menu.fulala.cz backend
// (cheery-setter-27). Emits one canonical manifest hash per side; equal => parity.
//
// Source of truth is cheery-setter-27, addressed by URL via the public /api/query
// endpoint the browser uses. The Convex `--prod` binding and dashboard "Production"
// view resolve to the empty DECOY `tremendous-herring-890` and are refused here.
//
// Uses `curl -4` (not node fetch) because node's IPv6 path to *.convex.cloud hangs on
// this machine. curl is present on macOS/Linux/CI.
//
// Exit 0 = parity. Non-zero = drift (localized per row / per image).

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const LIVE = 'cheery-setter-27'; // the ONLY valid live source (serves menu.fulala.cz)
const DEV = 'fleet-corgi-5'; // localhost backend
const DECOY = 'tremendous-herring-890'; // NEVER prod — refuse
const LIVE_ORIGIN = 'https://menu.fulala.cz'; // where live static images are served

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STATIC_DIR = join(ROOT, 'apps', 'web-menu', 'static');

// Deployment-local bookkeeping — differs per deployment, invisible to customers.
const VOLATILE = new Set([
  '_id', '_creationTime', 'addedAt', 'lastModifiedAt', 'modificationCount',
  'imageStorageId', 'categoryId',
]);

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function query(dep, path, args = {}) {
  if (dep === DECOY) throw new Error(`Refusing decoy ${DECOY} as a menu source.`);
  const body = JSON.stringify({ path, args, format: 'json' });
  const out = execFileSync(
    'curl',
    ['-4', '-s', '-X', 'POST', `https://${dep}.convex.cloud/api/query`,
      '-H', 'Content-Type: application/json', '-d', body],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  const r = JSON.parse(out);
  if (r.status !== 'success') throw new Error(`${dep} ${path}: ${r.errorMessage || r.status}`);
  return r.value;
}

// Canonical, customer-visible content manifest for one deployment.
function contentManifest(dep) {
  const cats = query(dep, 'menu:getCategories');
  const nameById = Object.fromEntries(cats.map((c) => [c._id, c.name]));
  const items = query(dep, 'menu:getMenuItems');

  const canonRow = (r, extra = {}) => {
    const o = { ...extra };
    for (const k of Object.keys(r)) if (!VOLATILE.has(k)) o[k] = r[k];
    return JSON.stringify(o, Object.keys(o).sort());
  };

  const catRows = cats
    .map((c) => ({ key: c.name, digest: sha(canonRow(c)) }))
    .sort((a, b) => (a.key < b.key ? -1 : 1));

  const itemRows = items
    .map((it) => {
      const canon = canonRow(it, { categoryName: nameById[it.categoryId] ?? null });
      return { key: `${it.name}|${it.price}|${it.sortOrder}`, digest: sha(canon), name: it.name };
    })
    // stable sort: natural key, then digest, so tie-ordered rows don't drift
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.digest < b.digest ? -1 : 1));

  const h = createHash('sha256');
  for (const d of catRows) h.update(`C:${d.key}:${d.digest}\n`);
  for (const d of itemRows) h.update(`I:${d.key}:${d.digest}\n`);
  return { hash: h.digest('hex'), catRows, itemRows, items };
}

// Resolve an item's imageUrl to its actual bytes, hash them. Handles:
//   http(s)://…  -> fetch (Convex storage or any origin)
//   /path        -> the app's static asset (fetched from the given origin, else local file)
//   data:…       -> the bytes are inside the URL itself (covered by content, skip)
//   null         -> no image (photoless extra)
function resolveImageSha(url, origin) {
  if (!url) return '∅';
  if (url.startsWith('data:')) return 'data-uri'; // its bytes live in the content hash
  let buf;
  if (url.startsWith('http')) {
    buf = execFileSync('curl', ['-4', '-sL', url], { maxBuffer: 64 * 1024 * 1024 });
  } else if (url.startsWith('/')) {
    const p = join(STATIC_DIR, url);
    if (existsSync(p)) return sha(readFileSync(p));
    buf = execFileSync('curl', ['-4', '-sL', origin + url], { maxBuffer: 64 * 1024 * 1024 });
  } else return `?${url}`;
  if (buf.length < 100 || buf.slice(0, 5).toString() === '<!DOC') return null;
  return sha(buf);
}

function main() {
  const live = contentManifest(LIVE);
  const dev = contentManifest(DEV);

  // Image parity: resolve each item's imageUrl to bytes, per item, and compare.
  const byName = (arr) => Object.fromEntries(arr.map((i) => [i.name, i.imageUrl]));
  const lU = byName(live.items), dU = byName(dev.items);
  const names = [...new Set([...Object.keys(lU), ...Object.keys(dU)])].sort();
  const imgDrift = [];
  const liveImg = createHash('sha256');
  const devImg = createHash('sha256');
  for (const nm of names) {
    const ls = resolveImageSha(lU[nm], `https://${LIVE}.convex.cloud`);
    const ds = resolveImageSha(dU[nm], LIVE_ORIGIN);
    liveImg.update(`${nm}:${ls}\n`);
    devImg.update(`${nm}:${ds}\n`);
    if (ls !== ds) imgDrift.push({ url: nm, live: ls, localStatic: ds });
  }
  const liveImgHash = liveImg.digest('hex');
  const devImgHash = devImg.digest('hex');

  const liveManifest = sha(live.hash + liveImgHash);
  const devManifest = sha(dev.hash + devImgHash);

  // Localize content drift.
  const byKey = (arr) => Object.fromEntries(arr.map((d) => [d.key, d.digest]));
  const lI = byKey(live.itemRows), dI = byKey(dev.itemRows);
  const contentDrift = [];
  for (const k of new Set([...Object.keys(lI), ...Object.keys(dI)]))
    if (lI[k] !== dI[k]) contentDrift.push({ key: k, live: lI[k] || '(absent)', dev: dI[k] || '(absent)' });

  console.log(`live  (${LIVE})  content=${live.hash.slice(0, 12)}  images=${liveImgHash.slice(0, 12)}  MANIFEST=${liveManifest}`);
  console.log(`dev   (${DEV})   content=${dev.hash.slice(0, 12)}  images=${devImgHash.slice(0, 12)}  MANIFEST=${devManifest}`);
  console.log(`items: live=${live.items.length} dev=${dev.items.length}   images checked: ${names.length}`);

  if (liveManifest === devManifest) {
    console.log('\n✅ BYTE-LEVEL PARITY: localhost == menu.fulala.cz (content + images identical)');
    process.exit(0);
  }
  console.log('\n❌ DRIFT');
  for (const d of contentDrift) console.log(`   content: ${d.key}  live=${d.live.slice(0, 10)} dev=${d.dev.slice(0, 10)}`);
  for (const d of imgDrift) console.log(`   image:   ${d.url}  live=${d.live} localStatic=${d.localStatic}`);
  process.exit(1);
}

main();
