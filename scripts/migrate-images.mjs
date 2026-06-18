#!/usr/bin/env node
/**
 * Migrate EVERY menu-item image into LOCAL Convex blob storage (spec: `menu-display`).
 *
 * Why this exists: the real prod export (cheery-setter-27) carries item images as
 * legacy `imageUrl`s — most are static paths (`/images/menu/x.webp`, served only
 * from web-menu's `static/` dir, so they 404 on the web-site /admin + /order
 * surfaces) and one is a giant inline `data:image/webp;base64,...` blob. Neither
 * resolves cleanly across apps. Blob storage does: `menu.ts resolveItemImage`
 * returns a signed Convex URL that works from any surface.
 *
 * Unlike the older `seed-images.mjs` (keyed by `itemCode`, which the prod export
 * does NOT have), this script links by the item's stable Convex `_id`, derived
 * entirely from what `loadRealMenu` already inserted — no hand-maintained mapping.
 *
 * Run it AFTER `loadRealMenu:run`, against the LOCAL deployment only:
 *
 *   PUBLIC_CONVEX_URL=http://127.0.0.1:3210 node scripts/migrate-images.mjs
 *
 * Idempotent: items already linked (`mediaId` set) are skipped by the query, so
 * re-running never duplicates blobs. NEVER point this at a production deployment.
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

// `convex` is a workspace dep of packages/backend (not hoisted to the repo root).
const backendRequire = createRequire(resolve(repoRoot, 'packages/backend/package.json'));
const { ConvexHttpClient } = backendRequire('convex/browser');
const { anyApi } = backendRequire('convex/server');

const CONVEX_URL = process.env.PUBLIC_CONVEX_URL ?? 'http://127.0.0.1:3210';
if (/convex\.cloud/.test(CONVEX_URL)) {
	console.error(`Refusing to run against a cloud deployment: ${CONVEX_URL}`);
	process.exit(1);
}

// Static `imageUrl`s resolve against web-menu's static dir (where the photos live).
const STATIC_ROOT = resolve(repoRoot, 'apps/web-menu/static');

const contentTypeFor = (p) =>
	p.endsWith('.webp') ? 'image/webp'
	: p.endsWith('.png') ? 'image/png'
	: p.endsWith('.jpg') || p.endsWith('.jpeg') ? 'image/jpeg'
	: 'application/octet-stream';

/**
 * Turn a legacy `imageUrl` into `{ bytes, contentType, filename }`.
 * Handles both inline `data:` URLs and static `/images/...` paths.
 */
async function resolveSource(imageUrl) {
	if (imageUrl.startsWith('data:')) {
		// data:image/webp;base64,XXXX
		const match = /^data:([^;]+);base64,(.*)$/s.exec(imageUrl);
		if (!match) throw new Error('Unparseable data: URL');
		const [, contentType, b64] = match;
		const ext = contentType.split('/')[1] ?? 'bin';
		return { bytes: Buffer.from(b64, 'base64'), contentType, filename: `inline.${ext}` };
	}
	// Static path — strip leading slash, read from web-menu/static.
	const rel = imageUrl.replace(/^\//, '');
	const abs = resolve(STATIC_ROOT, rel);
	const bytes = await readFile(abs);
	return { bytes, contentType: contentTypeFor(imageUrl), filename: rel.split('/').pop() };
}

async function main() {
	const client = new ConvexHttpClient(CONVEX_URL);
	console.log(`Migrating images → ${CONVEX_URL}`);

	const items = await client.query(anyApi.media.itemsWithUnmigratedImage, {});
	console.log(`${items.length} item(s) with an unmigrated image.\n`);

	let linked = 0;
	let skipped = 0;
	const failures = [];

	for (const { id, name, imageUrl } of items) {
		const label = imageUrl.startsWith('data:') ? '(inline base64)' : imageUrl;
		try {
			const { bytes, contentType, filename } = await resolveSource(imageUrl);

			const uploadUrl = await client.mutation(anyApi.media.generateUploadUrl, {});
			const res = await fetch(uploadUrl, {
				method: 'POST',
				headers: { 'Content-Type': contentType },
				body: bytes,
			});
			if (!res.ok) throw new Error(`upload failed: ${res.status}`);
			const { storageId } = await res.json();

			const result = await client.mutation(anyApi.media.linkItemImageById, {
				itemId: id,
				storageId,
				filename,
				contentType,
				alt: name,
			});
			if (result.linked) {
				linked++;
				console.log(`  ✓ ${name} ← ${label}`);
			} else {
				skipped++;
				console.log(`  • ${name} already linked — skipped`);
			}
		} catch (err) {
			failures.push({ name, imageUrl: label, error: String(err.message ?? err) });
			console.log(`  ✗ ${name} ← ${label}  (${err.message ?? err})`);
		}
	}

	console.log(`\nDone: ${linked} migrated, ${skipped} already present, ${failures.length} failed.`);
	if (failures.length) {
		console.log('\nFailures:');
		for (const f of failures) console.log(`  - ${f.name}: ${f.error}`);
		process.exit(1);
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
