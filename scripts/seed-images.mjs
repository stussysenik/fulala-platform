#!/usr/bin/env node
/**
 * Seed menu-item images into LOCAL Convex storage (spec: `menu-display`).
 *
 * Convex functions can't read the local filesystem, so this host-side script
 * reads the real photos from the repo, uploads each blob via `media.generateUploadUrl`,
 * and links it to a menu item with `media.linkItemImage` (idempotent). Run it
 * AFTER `seed.seedAll`, against the LOCAL deployment only.
 *
 *   PUBLIC_CONVEX_URL=http://127.0.0.1:3210 node scripts/seed-images.mjs
 *
 * NEVER point this at a production deployment.
 */

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createRequire } from 'node:module';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');

// `convex` is a workspace dep of packages/backend (pnpm doesn't hoist it to the
// repo root), so resolve it from there rather than from this script's location.
const backendRequire = createRequire(resolve(repoRoot, 'packages/backend/package.json'));
const { ConvexHttpClient } = backendRequire('convex/browser');
const { anyApi } = backendRequire('convex/server');

const CONVEX_URL = process.env.PUBLIC_CONVEX_URL ?? 'http://127.0.0.1:3210';
if (/convex\.cloud/.test(CONVEX_URL)) {
	console.error(`Refusing to run against a cloud deployment: ${CONVEX_URL}`);
	process.exit(1);
}

/**
 * itemCode → repo image path. Demo mappings for the localhost seed's two items;
 * the full, correctly-mapped catalog arrives with the legacy import (Phase 2.5).
 */
const MAPPING = [
	{ itemCode: 'D1', path: 'apps/web-menu/static/images/menu/0759_MQ.webp', alt: 'Pork soup dumplings' },
	{ itemCode: 'D2', path: 'apps/web-menu/static/images/menu/0579_MQ.webp', alt: 'Shrimp dumplings' },
	{ itemCode: 'D3', path: 'apps/web-menu/static/images/menu/0622_MQ.webp', alt: 'Veggie dumplings' },
	{ itemCode: 'A1', path: 'apps/web-menu/static/images/menu/0697_MQ.webp', alt: 'Classic Pork Bao' },
	{ itemCode: 'A2', path: 'apps/web-menu/static/images/menu/0704_MQ.webp', alt: 'Spicy Beef Bao' },
	{ itemCode: 'A3', path: 'apps/web-menu/static/images/menu/0723_MQ.webp', alt: 'Mushroom Veggie Bao' },
	{ itemCode: 'N1', path: 'apps/web-menu/static/images/menu/0659_MQ.webp', alt: 'Dan Dan Noodles' },
	{ itemCode: 'N2', path: 'apps/web-menu/static/images/menu/0684_MQ.webp', alt: 'Beef Brisket Noodles' },
	{ itemCode: 'N3', path: 'apps/web-menu/static/images/menu/0642_MQ.webp', alt: 'Veggie Stir-fry Noodles' },
	{ itemCode: 'S1', path: 'apps/web-menu/static/images/menu/0625_MQ.webp', alt: 'Smashed Cucumber Salad' },
	{ itemCode: 'S2', path: 'apps/web-menu/static/images/menu/0560_MQ.webp', alt: 'Edamame' },
	{ itemCode: 'S3', path: 'apps/web-menu/static/images/menu/0779_MQ.webp', alt: 'Spring Rolls' },
	{ itemCode: 'B1', path: 'apps/web-menu/static/images/drinks/coffee.webp', alt: 'Jasmine tea' },
	{ itemCode: 'B2', path: 'apps/web-menu/static/images/drinks/tsingtao.webp', alt: 'Tsingtao Beer' },
	{ itemCode: 'B3', path: 'apps/web-menu/static/images/drinks/kofola.webp', alt: 'Kofola' },
	{ itemCode: 'B4', path: 'apps/web-menu/static/images/drinks/wanglaoji.webp', alt: 'Wang Lao Ji' },
	{ itemCode: 'B5', path: 'apps/web-menu/static/images/drinks/lemonade.webp', alt: 'Homemade Lemonade' },
];

const contentTypeFor = (p) =>
	p.endsWith('.webp') ? 'image/webp'
	: p.endsWith('.png') ? 'image/png'
	: p.endsWith('.jpg') || p.endsWith('.jpeg') ? 'image/jpeg'
	: 'application/octet-stream';

async function main() {
	const client = new ConvexHttpClient(CONVEX_URL);
	console.log(`Seeding images → ${CONVEX_URL}`);

	let linked = 0;
	let skipped = 0;
	for (const { itemCode, path, alt } of MAPPING) {
		const abs = resolve(repoRoot, path);
		const bytes = await readFile(abs);
		const contentType = contentTypeFor(path);

		const uploadUrl = await client.mutation(anyApi.media.generateUploadUrl, {});
		const res = await fetch(uploadUrl, {
			method: 'POST',
			headers: { 'Content-Type': contentType },
			body: bytes,
		});
		if (!res.ok) throw new Error(`upload failed for ${path}: ${res.status}`);
		const { storageId } = await res.json();

		const result = await client.mutation(anyApi.media.linkItemImage, {
			itemCode,
			storageId,
			filename: path.split('/').pop(),
			contentType,
			alt,
		});
		if (result.linked) {
			linked++;
			console.log(`  ✓ ${itemCode} ← ${path}`);
		} else {
			skipped++;
			console.log(`  • ${itemCode} already linked — skipped`);
		}
	}
	console.log(`Done: ${linked} linked, ${skipped} already present.`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
