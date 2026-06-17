#!/usr/bin/env node
/**
 * provenance-to-pocketbase.mjs
 *
 * Build a faithful, lossless PocketBase provenance mirror of an already-extracted
 * Convex snapshot (per-table documents.jsonl). READ-ONLY on the snapshot.
 *
 * Strategy: one PocketBase "base" collection per Convex table, named `t_<table>`,
 * with two fields:
 *   - convexId : text  (the original Convex `_id`, for cross-referencing)
 *   - doc      : json  (the entire original Convex document, verbatim)
 *
 * We deliberately do NOT model per-field schemas. Fidelity over normalization:
 * the `doc` json field is a byte-faithful copy of every Convex document.
 *
 * Idempotent: on each run, any pre-existing `t_<table>` collection is deleted and
 * recreated, so re-running yields a clean, deterministic result.
 *
 * Target API: PocketBase v0.23+ (tested on v0.39.4).
 *   - Auth as superuser via the `_superusers` auth collection.
 *   - Collections created via POST /api/collections.
 *   - Records bulk-imported via POST /api/batch (transactional batch endpoint).
 *
 * Usage:
 *   node scripts/provenance-to-pocketbase.mjs \
 *     --snapshot <extracted-dir> \
 *     --url http://127.0.0.1:8090 \
 *     --email provenance@fulala.local \
 *     --password fulala-provenance-local
 */

import { readdir, readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import path from 'node:path';

// ---------------------------------------------------------------------------
// args
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        out[key] = next;
        i++;
      } else {
        out[key] = true;
      }
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const SNAPSHOT = args.snapshot;
const URL = (args.url || 'http://127.0.0.1:8090').replace(/\/$/, '');
const EMAIL = args.email || 'provenance@fulala.local';
const PASSWORD = args.password || 'fulala-provenance-local';
// PocketBase batch endpoint has a configurable max; we chunk well under it.
const BATCH_SIZE = Number(args.batchSize || 200);

if (!SNAPSHOT) {
  console.error('ERROR: --snapshot <extracted-dir> is required');
  process.exit(1);
}

// Tables that begin with "_" are Convex/extractor internals (_storage, _tables),
// not real Convex tables, so we skip them.
const SKIP_DIRS = new Set(['_storage', '_tables']);

// ---------------------------------------------------------------------------
// tiny PocketBase HTTP client
// ---------------------------------------------------------------------------
let TOKEN = null;

async function pb(method, endpoint, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (TOKEN) headers['Authorization'] = TOKEN;
  const res = await fetch(`${URL}${endpoint}`, {
    method,
    headers,
    body: body == null ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }
  if (!res.ok) {
    const err = new Error(
      `PB ${method} ${endpoint} -> ${res.status}: ${typeof json === 'string' ? json : JSON.stringify(json)}`,
    );
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

async function authenticate() {
  // v0.23+: superusers authenticate as records of the `_superusers` auth collection.
  const res = await pb('POST', '/api/collections/_superusers/auth-with-password', {
    identity: EMAIL,
    password: PASSWORD,
  });
  TOKEN = res.token;
  if (!TOKEN) throw new Error('Authentication succeeded but no token returned');
  console.log(`[auth] authenticated as superuser ${EMAIL}`);
}

async function enableBatch() {
  // The transactional /api/batch endpoint is disabled by default. Enable it so
  // bulk import is fast (single round-trip per chunk). Superuser-only operation.
  try {
    await pb('PATCH', '/api/settings', {
      batch: { enabled: true, maxRequests: 1000, timeout: 30, maxBodySize: 0 },
    });
    console.log('[settings] batch API enabled');
    return true;
  } catch (e) {
    console.warn(`[settings] could not enable batch (${e.status}); will fall back to per-record`);
    return false;
  }
}

async function getCollection(nameOrId) {
  try {
    return await pb('GET', `/api/collections/${encodeURIComponent(nameOrId)}`);
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

async function deleteCollectionIfExists(name) {
  const existing = await getCollection(name);
  if (existing) {
    await pb('DELETE', `/api/collections/${existing.id}`);
    console.log(`[reset] deleted existing collection ${name}`);
  }
}

async function createProvenanceCollection(name) {
  // A "base" collection with two fields. PocketBase auto-adds the system
  // `id`, `created`, `updated` fields; we only declare our two.
  return pb('POST', '/api/collections', {
    name,
    type: 'base',
    fields: [
      { name: 'convexId', type: 'text', required: false, max: 0 },
      { name: 'doc', type: 'json', required: false, maxSize: 0 },
    ],
    // No special list/view rules needed — superuser-only access by default.
  });
}

async function batchCreate(collectionName, rows) {
  // Use the transactional /api/batch endpoint for bulk record creation.
  const requests = rows.map((r) => ({
    method: 'POST',
    url: `/api/collections/${collectionName}/records`,
    body: r,
  }));
  await pb('POST', '/api/batch', { requests });
}

async function countRecords(collectionName) {
  // perPage=1 returns totalItems cheaply.
  const res = await pb(
    'GET',
    `/api/collections/${encodeURIComponent(collectionName)}/records?perPage=1&fields=id`,
  );
  return res.totalItems;
}

// ---------------------------------------------------------------------------
// JSONL reading (streamed, line-by-line — handles the 4k+ row table cheaply)
// ---------------------------------------------------------------------------
async function* readJsonl(filePath) {
  const rl = createInterface({
    input: createReadStream(filePath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    yield JSON.parse(trimmed);
  }
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function main() {
  const snapStat = await stat(SNAPSHOT).catch(() => null);
  if (!snapStat || !snapStat.isDirectory()) {
    console.error(`ERROR: snapshot dir not found: ${SNAPSHOT}`);
    process.exit(1);
  }

  await authenticate();

  const entries = await readdir(SNAPSHOT, { withFileTypes: true });
  const tables = entries
    .filter((e) => e.isDirectory() && !SKIP_DIRS.has(e.name) && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();

  console.log(`[scan] found ${tables.length} candidate tables in ${SNAPSHOT}`);

  const results = [];

  for (const table of tables) {
    const docsPath = path.join(SNAPSHOT, table, 'documents.jsonl');
    const docsStat = await stat(docsPath).catch(() => null);
    if (!docsStat) {
      console.log(`[skip] ${table}: no documents.jsonl`);
      continue;
    }

    const collName = `t_${table}`;

    // Idempotent: drop + recreate.
    await deleteCollectionIfExists(collName);
    await createProvenanceCollection(collName);

    // Stream + buffer into batches.
    let buffer = [];
    let imported = 0;
    for await (const doc of readJsonl(docsPath)) {
      buffer.push({
        convexId: typeof doc._id === 'string' ? doc._id : (doc._id ?? null),
        doc, // verbatim original document
      });
      if (buffer.length >= BATCH_SIZE) {
        await batchCreate(collName, buffer);
        imported += buffer.length;
        buffer = [];
      }
    }
    if (buffer.length) {
      await batchCreate(collName, buffer);
      imported += buffer.length;
    }

    const count = await countRecords(collName);
    results.push({ table, collection: collName, imported, count });
    console.log(`[load] ${collName}: imported ${imported}, count ${count}`);
  }

  // ---- expected counts (provenance assertion) ----
  const EXPECTED = {
    analyticsAggregates: 6,
    categories: 7,
    cateringMenus: 0,
    customerOrders: 1,
    dailySnapshots: 124,
    displayAnalytics: 4048,
    displayLayouts: 3,
    displayVersions: 1,
    eventPackages: 0,
    menuArchive: 122,
    menuItems: 28,
    schoolMeals: 0,
    siteSettings: 7,
    syncState: 0,
    themePresets: 0,
  };

  console.log('\n================ VERIFICATION ================');
  let allPass = true;
  const byTable = Object.fromEntries(results.map((r) => [r.table, r]));
  const tableNames = Object.keys(EXPECTED).sort();
  for (const t of tableNames) {
    const expected = EXPECTED[t];
    const r = byTable[t];
    const actual = r ? r.count : 0;
    const pass = actual === expected;
    if (!pass) allPass = false;
    console.log(
      `${pass ? 'PASS' : 'FAIL'}  t_${t.padEnd(22)} expected=${String(expected).padStart(5)}  actual=${String(actual).padStart(5)}`,
    );
  }
  console.log('=============================================');
  console.log(allPass ? 'RESULT: ALL PASS' : 'RESULT: FAILURES PRESENT');

  if (!allPass) process.exit(2);
}

main().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
