#!/usr/bin/env node
/**
 * Bundle budget enforcement — the 30 MB hard ceiling.
 *
 * Runs after `vite build` and fails (exit 1) if the build output exceeds
 * the budget. Also prints the target breakdown so a PR author sees where
 * they stand against the softer targets.
 *
 * Budget (hard ceiling): 30 MB
 * Targets: JS < 500 KB gzipped, fonts < 2 MB, images < 10 MB, HTML < 1 MB, total < 15 MB
 *
 * Usage: node scripts/bundle-budget.mjs [outputDir]
 * Default outputDir: apps/fulala/.vercel/output (falls back to apps/web-menu/.vercel/output)
 */

import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { existsSync } from 'node:fs';

const HARD_CEILING_MB = 30;
const TARGET_TOTAL_MB = 15;
const TARGETS = {
	js: { limit: 0.5, label: 'JS bundles (gzipped estimate)' },
	fonts: { limit: 2, label: 'Fonts' },
	images: { limit: 10, label: 'Images' },
	html: { limit: 1, label: 'HTML' }
};

const MB = 1024 * 1024;

/**
 * Resolve the build output directory.
 * Tries the consolidated app first, then falls back to the legacy web-menu path
 * during the transition period.
 */
function resolveOutputDir() {
	const explicit = process.argv[2];
	if (explicit) return explicit;

	const candidates = ['apps/fulala/.vercel/output', 'apps/web-menu/.vercel/output'];
	for (const c of candidates) {
		if (existsSync(c)) return c;
	}
	return candidates[0]; // default — will fail below with a clear message
}

/** Recursively collect files with their sizes and extensions. */
function collectFiles(dir, base = dir) {
	const result = [];
	let entries;
	try {
		entries = readdirSync(dir, { withFileTypes: true });
	} catch {
		return result;
	}
	for (const entry of entries) {
		const full = join(dir, entry.name);
		if (entry.isDirectory()) {
			result.push(...collectFiles(full, base));
		} else {
			const stat = statSync(full);
			const ext = entry.name.split('.').pop()?.toLowerCase() ?? '';
			result.push({ path: relative(base, full), size: stat.size, ext });
		}
	}
	return result;
}

/** Classify a file into a budget bucket. */
function classify(ext) {
	if (['js', 'mjs', 'cjs'].includes(ext)) return 'js';
	if (['css'].includes(ext)) return 'css';
	if (['woff', 'woff2', 'ttf', 'otf', 'eot'].includes(ext)) return 'fonts';
	if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'svg'].includes(ext)) return 'images';
	if (['html', 'htm'].includes(ext)) return 'html';
	if (['json', 'map'].includes(ext)) return 'other';
	return 'assets';
}

function formatSize(bytes) {
	if (bytes >= MB) return `${(bytes / MB).toFixed(2)} MB`;
	return `${(bytes / 1024).toFixed(1)} KB`;
}

// --- Main -------------------------------------------------------------------

const outputDir = resolveOutputDir();

if (!existsSync(outputDir)) {
	console.error(`❌ Build output not found: ${outputDir}`);
	console.error('   Run `pnpm build` first.');
	process.exit(2);
}

const files = collectFiles(outputDir);
if (files.length === 0) {
	console.error(`❌ Build output is empty: ${outputDir}`);
	process.exit(2);
}

// Sum by bucket
const buckets = {};
for (const f of files) {
	const bucket = classify(f.ext);
	buckets[bucket] = (buckets[bucket] ?? 0) + f.size;
}

const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
const totalMB = totalBytes / MB;

// --- Report ------------------------------------------------------------------

console.log(`\n📦 Bundle Budget Report — ${outputDir}\n`);
console.log('Bucket          Size      Target    Status');
console.log('─'.repeat(55));

const bucketOrder = ['js', 'css', 'fonts', 'images', 'html', 'assets', 'other'];
let warnings = 0;

for (const bucket of bucketOrder) {
	const bytes = buckets[bucket] ?? 0;
	if (bytes === 0 && !['js', 'css', 'html'].includes(bucket)) continue;

	const target = TARGETS[bucket];
	const targetStr = target ? `≤ ${target.limit} MB` : '—';
	const status = target
		? bytes / MB <= target.limit
			? '✅'
			: (warnings++, '⚠️  OVER')
		: '✅';

	console.log(
		`${bucket.padEnd(15)} ${formatSize(bytes).padStart(9)} ${targetStr.padStart(9)}   ${status}`
	);
}

console.log('─'.repeat(55));
console.log(`${'TOTAL'.padEnd(15)} ${formatSize(totalBytes).padStart(9)} ≤ ${TARGET_TOTAL_MB} MB target / ${HARD_CEILING_MB} MB hard`);

// --- Verdict -----------------------------------------------------------------

const overTarget = totalMB > TARGET_TOTAL_MB;
const overCeiling = totalMB > HARD_CEILING_MB;

if (overCeiling) {
	console.error(
		`\n❌ BUDGET EXCEEDED: ${totalMB.toFixed(2)} MB > ${HARD_CEILING_MB} MB hard ceiling.`
	);
	console.error('   PR cannot be merged. Trim assets or split bundles.');
	process.exit(1);
}

if (overTarget) {
	console.warn(
		`\n⚠️  Over target (${totalMB.toFixed(2)} MB > ${TARGET_TOTAL_MB} MB) but under hard ceiling.`
	);
	console.warn('   Not a merge blocker, but flag in PR review.');
} else {
	console.log(`\n✅ Within budget: ${totalMB.toFixed(2)} MB ≤ ${TARGET_TOTAL_MB} MB target.`);
}

if (warnings > 0) {
	console.warn(`\n⚠️  ${warnings} bucket(s) over individual target (see above).`);
}

process.exit(0);
