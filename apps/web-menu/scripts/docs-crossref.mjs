#!/usr/bin/env node
/**
 * 6.3 gate — docs ⇄ spec cross-reference.
 *
 * The DOCS/ tree is a *projection* of the OpenSpec requirements, not a second
 * truth. This check enforces that contract mechanically:
 *   - every `### Requirement:` title in the spec appears (verbatim, normalized)
 *     in a DOCS coverage table (a markdown table whose header reads "Proven by");
 *   - no DOCS coverage row names something that is not a spec requirement.
 *
 * Exit 0 = the projection is faithful. Run manually or wire into CI.
 */
import { readFileSync, readdirSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
// scripts/ lives at apps/web-menu/scripts/; openspec/ and docs/ are at the repo root.
const ROOT = resolve(__dirname, "../../..");
const norm = (s) => s.toLowerCase().replace(/[^\w\s]/g, "").replace(/\s+/g, " ").trim();

// The gate is scoped to the change under construction. The DOCS tree is built
// per-change; checking it against every shipped spec would demand retroactive
// docs for work that already landed. Pass the change dir name, or set DEFAULT.
const CHANGE = process.argv[2] ?? "reserve-and-prepay";

// 1. Collect spec requirement titles (the source of truth) for THIS change.
//    Walk the change's specs/ with readdirSync (no glob dependency).
function walk(dir) {
	let out = [];
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, e.name);
		if (e.isDirectory()) out = out.concat(walk(p));
		else if (e.name === "spec.md") out.push(p);
	}
	return out;
}
const specList = walk(resolve(ROOT, "openspec/changes", CHANGE, "specs"));
let specReqs = [];
for (const f of specList) {
	for (const m of readFileSync(resolve(ROOT, f), "utf8").matchAll(
		/### (?:ADDED|MODIFIED )?Requirement: (.+)/g,
	)) {
		specReqs.push(m[1].trim());
	}
}

// 2. Collect DOCS coverage-table rows (header cell matches /proven by/i) for
//    THIS change's coverage docs only. A change owns its <change>.mdx plus,
//    for each spec sub-dir under its specs/, a same-named <subdir>.mdx
//    (e.g. reserve-and-prepay → reserve-and-prepay.mdx + cross-device-checkout.mdx).
//    Reading the whole dir would pull in other changes' coverage rows and report
//    them as dangling against this change's spec. Reference docs (README, capacity,
//    tender-model, …) carry no "Proven by" table, so they're never candidates.
const docsDir = resolve(ROOT, "docs/DOCS");
const specDir = resolve(ROOT, "openspec/changes", CHANGE, "specs");
const docNames = new Set([CHANGE]);
if (existsSync(specDir)) {
	for (const e of readdirSync(specDir, { withFileTypes: true })) {
		if (e.isDirectory()) docNames.add(e.name);
	}
}
const docsList = [...docNames]
	.map((n) => resolve(docsDir, `${n}.mdx`))
	.filter(existsSync);
const covered = [];
for (const f of docsList) {
	const lines = readFileSync(f, "utf8").split("\n");
	for (let i = 0; i < lines.length; i++) {
		if (/proven by/i.test(lines[i]) && lines[i].startsWith("|")) {
			for (let j = i + 2; j < lines.length; j++) {
				const ln = lines[j].trim();
				if (!ln.startsWith("|")) break;
				const cells = ln.split("|").map((c) => c.trim());
				if (cells.length < 2 || /^---+$/.test(cells[1])) continue;
				covered.push(cells[1]);
			}
		}
	}
}

const coveredSet = new Set(covered.map(norm));
const specSet = new Set(specReqs.map(norm));
const missing = specReqs.filter((r) => !coveredSet.has(norm(r)));
const dangling = covered.filter((c) => !specSet.has(norm(c)));

console.log(`spec requirements: ${specReqs.length}`);
console.log(`DOCS coverage rows: ${covered.length}`);
console.log(`MISSING (in spec, not covered): ${missing.length}`);
missing.forEach((m) => console.log("  - " + m));
console.log(`DANGLING (in DOCS, not a spec requirement): ${dangling.length}`);
dangling.forEach((d) => console.log("  - " + d));

if (missing.length !== 0 || dangling.length !== 0) {
	console.error("docs-crossref: projection is NOT faithful to the spec.");
	process.exit(1);
}
console.log("docs-crossref: OK — every spec requirement covered, nothing extra.");
