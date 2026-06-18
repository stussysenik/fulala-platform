#!/usr/bin/env node
/**
 * Take over EVERY menu-item image into LOCAL Convex blob storage, faithfully
 * (spec: `menu-display`). Run AFTER `loadRealMenu:run`, LOCAL deployment only:
 *
 *   PUBLIC_CONVEX_URL=http://127.0.0.1:3210 node scripts/migrate-images.mjs
 *
 * Source of truth, per item, in priority order:
 *   1. REAL prod photo — `packages/backend/seed-assets/menu/manifest.json` maps
 *      item `name` → the actual uploaded blob (recovered from the cheery-setter-27
 *      export's `imageStorageId`/`_storage`, committed byte-identical). This is
 *      why images finally MATCH: prod kept the real photo in `imageStorageId`,
 *      while the older `imageUrl` was a reused-placeholder layer.
 *   2. Legacy static `imageUrl` (`/images/...`) — the items prod only ever had a
 *      static path for; read from web-menu's `static/` dir.
 *   3. Inline `data:` URL — decoded in place (defensive; the export's one base64
 *      item is now covered by case 1).
 * Items with none of the above stay imageless (prod genuinely has no photo).
 *
 * Links by stable Convex `_id` and clears the legacy `imageUrl`, so every item
 * ends up pointing at a signed Convex URL that resolves from ANY app — the
 * substrate for centralising the menu surfaces. Idempotent: items that already
 * have a `mediaId` are skipped. NEVER point this at a cloud deployment.
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

const backendRequire = createRequire(resolve(repoRoot, 'packages/backend/package.json'));
const { ConvexHttpClient } = backendRequire('convex/browser');
const { anyApi } = backendRequire('convex/server');

const CONVEX_URL = process.env.PUBLIC_CONVEX_URL ?? 'http://127.0.0.1:3210';
if (/convex\.cloud/.test(CONVEX_URL)) {
	console.error(`Refusing to run against a cloud deployment: ${CONVEX_URL}`);
	process.exit(1);
}

const SEED_DIR = resolve(repoRoot, 'packages/backend/seed-assets/menu');
const STATIC_ROOT = resolve(repoRoot, 'apps/web-menu/static');

const contentTypeFor = (p) =>
	p.endsWith('.webp') ? 'image/webp'
	: p.endsWith('.png') ? 'image/png'
	: p.endsWith('.jpg') || p.endsWith('.jpeg') ? 'image/jpeg'
	: 'application/octet-stream';

/** Resolve an item to its image bytes, or null if it has no image. */
async function resolveSource(item, manifestByName) {
	const real = manifestByName.get(item.name);
	if (real) {
		const bytes = await readFile(resolve(SEED_DIR, real.file));
		return { kind: 'real', bytes, contentType: real.contentType, filename: real.file, alt: real.alt };
	}
	const url = item.imageUrl;
	if (url && url.startsWith('data:')) {
		const m = /^data:([^;]+);base64,(.*)$/s.exec(url);
		if (!m) throw new Error('Unparseable data: URL');
		const ext = m[1].split('/')[1] ?? 'bin';
		return { kind: 'base64', bytes: Buffer.from(m[2], 'base64'), contentType: m[1], filename: `inline.${ext}`, alt: item.name };
	}
	if (url) {
		const rel = url.replace(/^\//, '');
		const bytes = await readFile(resolve(STATIC_ROOT, rel));
		return { kind: 'static', bytes, contentType: contentTypeFor(url), filename: rel.split('/').pop(), alt: item.name };
	}
	return null; // imageless
}

async function main() {
	const client = new ConvexHttpClient(CONVEX_URL);
	console.log(`Taking over images → ${CONVEX_URL}`);

	const manifest = JSON.parse(await readFile(resolve(SEED_DIR, 'manifest.json'), 'utf8'));
	const manifestByName = new Map(manifest.map((m) => [m.name, m]));

	const items = await client.query(anyApi.media.itemsForImageMigration, {});
	const pending = items.filter((i) => !i.hasMedia);
	console.log(`${items.length} items | ${pending.length} need an image | ${manifest.length} real prod photos available\n`);

	const tally = { real: 0, static: 0, base64: 0, imageless: 0, skipped: 0 };
	const failures = [];

	for (const item of pending) {
		try {
			const src = await resolveSource(item, manifestByName);
			if (!src) {
				tally.imageless++;
				console.log(`  ·  ${item.name}  (no image in prod)`);
				continue;
			}
			const uploadUrl = await client.mutation(anyApi.media.generateUploadUrl, {});
			const res = await fetch(uploadUrl, { method: 'POST', headers: { 'Content-Type': src.contentType }, body: src.bytes });
			if (!res.ok) throw new Error(`upload failed: ${res.status}`);
			const { storageId } = await res.json();

			const result = await client.mutation(anyApi.media.linkItemImageById, {
				itemId: item.id, storageId, filename: src.filename, contentType: src.contentType, alt: src.alt,
			});
			if (result.linked) {
				tally[src.kind]++;
				const tag = src.kind === 'real' ? '★ REAL' : src.kind;
				console.log(`  ✓ ${item.name}  ←  ${tag} (${src.filename})`);
			} else {
				tally.skipped++;
				console.log(`  • ${item.name} already linked — skipped`);
			}
		} catch (err) {
			failures.push({ name: item.name, error: String(err.message ?? err) });
			console.log(`  ✗ ${item.name}  (${err.message ?? err})`);
		}
	}

	console.log(`\nDone: ${tally.real} real, ${tally.static} static, ${tally.base64} base64, ${tally.imageless} imageless, ${tally.skipped} skipped, ${failures.length} failed.`);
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
