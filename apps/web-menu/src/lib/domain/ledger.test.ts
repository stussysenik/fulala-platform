import { describe, it, expect } from 'vitest';
import {
	GENESIS_HASH,
	canonicalize,
	sha256Hex,
	hashEvent,
	verifyChain,
	itemAddedSummary,
	stageSummary,
	submittedSummary,
	paidSummary,
	type LedgerEventCore,
	type LedgerRecord,
} from './ledger';

describe('canonicalize — deterministic, key-order-independent serialization', () => {
	it('sorts object keys so equal data hashes equally regardless of insertion order', () => {
		expect(canonicalize({ b: 1, a: 2 })).toBe(canonicalize({ a: 2, b: 1 }));
	});
	it('recurses into nested objects and arrays', () => {
		expect(canonicalize({ items: [{ q: 2, n: 'x' }] })).toBe('{"items":[{"n":"x","q":2}]}');
	});
	it('handles primitives and null', () => {
		expect(canonicalize(null)).toBe('null');
		expect(canonicalize(42)).toBe('42');
		expect(canonicalize('hi')).toBe('"hi"');
	});
});

describe('sha256Hex — known vectors', () => {
	it('hashes the empty string to the canonical SHA-256 of empty', async () => {
		expect(await sha256Hex('')).toBe(
			'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
		);
	});
	it('hashes "abc" to its canonical SHA-256', async () => {
		expect(await sha256Hex('abc')).toBe(
			'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
		);
	});
});

// Build a valid chain the way the Convex append path does, so the test exercises
// the exact same hashing the server uses.
async function buildChain(
	cores: Omit<LedgerEventCore, 'seq' | 'prevHash'>[]
): Promise<LedgerRecord[]> {
	const records: LedgerRecord[] = [];
	let prevHash = GENESIS_HASH;
	let seq = 1;
	for (const c of cores) {
		const core: LedgerEventCore = { ...c, seq, prevHash };
		const hash = await hashEvent(core);
		records.push({ ...core, hash });
		prevHash = hash;
		seq++;
	}
	return records;
}

const sampleCores = (orderId = 'order_1'): Omit<LedgerEventCore, 'seq' | 'prevHash'>[] => [
	{ orderId, action: 'created', summary: 'Order started', payload: {}, at: 1000 },
	{ orderId, action: 'item_added', summary: 'Added 2× Beef Noodles', payload: { name: 'Beef Noodles', quantity: 2 }, at: 2000 },
	{ orderId, action: 'submitted', summary: 'Submitted Q1 — 1 item', payload: { dailyNumber: 1, total: 348 }, at: 3000 },
];

describe('verifyChain — tamper evidence', () => {
	it('accepts an untouched chain', async () => {
		const chain = await buildChain(sampleCores());
		expect(await verifyChain(chain)).toEqual({ ok: true, checkedThrough: 3 });
	});

	it('verifies regardless of incoming order (sorts by seq first)', async () => {
		const chain = await buildChain(sampleCores());
		const shuffled = [chain[2], chain[0], chain[1]];
		expect((await verifyChain(shuffled)).ok).toBe(true);
	});

	it('detects a retro-edited payload (hash mismatch)', async () => {
		const chain = await buildChain(sampleCores());
		const tampered = chain.map((e, i) =>
			i === 1 ? { ...e, payload: { name: 'Beef Noodles', quantity: 9 } } : e
		);
		const result = await verifyChain(tampered);
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.brokenAtSeq).toBe(2);
	});

	it('detects a broken link (prevHash no longer matches)', async () => {
		const chain = await buildChain(sampleCores());
		const tampered = chain.map((e) => (e.seq === 3 ? { ...e, prevHash: GENESIS_HASH } : e));
		const result = await verifyChain(tampered);
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.brokenAtSeq).toBe(3);
	});

	it('detects a removed event (sequence gap)', async () => {
		const chain = await buildChain(sampleCores());
		const result = await verifyChain([chain[0], chain[2]]);
		expect(result.ok).toBe(false);
		if (!result.ok) expect(result.brokenAtSeq).toBe(3);
	});

	it('an empty chain is trivially valid', async () => {
		expect(await verifyChain([])).toEqual({ ok: true, checkedThrough: 0 });
	});
});

describe('human-readable summaries — the Google-Docs-history surface', () => {
	it('itemAddedSummary prefixes quantity only when more than one', () => {
		expect(itemAddedSummary({ name: 'Beef Noodles', quantity: 1 })).toBe('Added Beef Noodles');
		expect(itemAddedSummary({ name: 'Beef Noodles', quantity: 3 })).toBe('Added 3× Beef Noodles');
	});
	it('stageSummary speaks in kitchen terms', () => {
		expect(stageSummary('preparing')).toBe('Sent to the kitchen');
		expect(stageSummary('ready')).toBe('Ready to serve');
		expect(stageSummary('served')).toBe('Served to the table');
	});
	it('submittedSummary pluralizes the item count', () => {
		expect(submittedSummary('Q1', 1)).toBe('Submitted Q1 — 1 item');
		expect(submittedSummary('Q47', 3)).toBe('Submitted Q47 — 3 items');
	});
	it('paidSummary states the amount and method', () => {
		expect(paidSummary(348)).toBe('Paid 348 Kč by card');
		// cs-CZ groups thousands with a non-breaking space — assert via the same call.
		expect(paidSummary(1200, 'cash')).toBe(`Paid ${(1200).toLocaleString('cs-CZ')} Kč by cash`);
	});
});
