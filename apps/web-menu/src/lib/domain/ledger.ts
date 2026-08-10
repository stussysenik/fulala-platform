/**
 * Tamper-evident order history — a hash-chained, append-only ledger that reads
 * like Google Docs version history. Each event carries a human `summary`
 * ("Added 2× Beef Noodles") for the timeline UI; underneath, every event's
 * sha256 `hash` folds in the prior event's hash, so any after-the-fact edit to
 * an earlier event invalidates every hash that follows it — making silent
 * rewrites of order history detectable.
 *
 * Functional core, imperative shell: pure TS with zero Convex/Svelte imports,
 * so the exact same hashing and verification run in three places —
 *  - the Convex append path (authoritative `appendLedgerEvent`)
 *  - the admin history view / verify badge
 *  - unit tests (against known SHA-256 vectors, without a database).
 *
 * `sha256Hex` uses the Web Crypto `crypto.subtle.digest` available identically
 * in Node (Vitest) and the Convex runtime — SHA-256 is deterministic, so it is
 * safe to call inside queries and mutations.
 */

export const GENESIS_HASH = '0'.repeat(64);

/**
 * The lifecycle moments worth recording — the readable story of one order.
 *
 * `reserved` / `confirmed` / `reservation_released` are the reserve-and-prepay
 * events. They ride the SAME chain as the money events so the table and the
 * payment are independently auditable in one timeline — the fold never
 * conflates "the table was held" with "the money moved", but the hash chain
 * proves neither was silently rewritten.
 */
export type LedgerAction =
	| 'created'
	| 'item_added'
	| 'submitted'
	| 'kds_advanced'
	| 'paid'
	| 'refunded'
	| 'cancelled'
	| 'completed'
	| 'reserved'
	| 'confirmed'
	| 'reservation_released'
	| 'printed';

/** Kitchen stages an order passes through (mirrors `kdsStatus`). */
export type KitchenStage = 'preparing' | 'ready' | 'served';

/**
 * The fields that are hashed. Order/system fields like Convex `_id` are
 * deliberately excluded — they don't exist when the hash is first computed, so
 * verification reconstructs the core from exactly these fields and nothing else.
 */
export interface LedgerEventCore {
	seq: number; // global, monotonic, 1-based position in the chain
	orderId: string; // which order this event belongs to
	action: LedgerAction;
	summary: string; // human-readable timeline line
	payload: unknown; // structured snapshot/delta for the action
	prevHash: string; // hash of event seq-1 (GENESIS_HASH for seq 1)
	at: number; // event time (ms)
}

/** A stored ledger event: the hashed core plus its own resulting hash. */
export interface LedgerRecord extends LedgerEventCore {
	hash: string;
}

export type VerifyResult =
	| { ok: true; checkedThrough: number }
	| { ok: false; brokenAtSeq: number; reason: 'sequence gap' | 'broken link' | 'hash mismatch' };

/**
 * Deterministic JSON: object keys are sorted recursively so that semantically
 * equal data always serializes — and therefore hashes — identically, no matter
 * what order the keys happened to be written in.
 */
export function canonicalize(value: unknown): string {
	if (value === null || typeof value !== 'object') return JSON.stringify(value);
	if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
	const obj = value as Record<string, unknown>;
	const entries = Object.keys(obj)
		.sort()
		.map((k) => `${JSON.stringify(k)}:${canonicalize(obj[k])}`);
	return `{${entries.join(',')}}`;
}

/** Lowercase-hex SHA-256 of a UTF-8 string. */
export async function sha256Hex(input: string): Promise<string> {
	const bytes = new TextEncoder().encode(input);
	const digest = await crypto.subtle.digest('SHA-256', bytes);
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Hash one event's core (which already embeds `prevHash` — that's the chain link). */
export function hashEvent(core: LedgerEventCore): Promise<string> {
	return sha256Hex(canonicalize(core));
}

/** Reconstruct the hashed core from a record, ignoring any extra (system) fields. */
function coreOf(e: LedgerRecord): LedgerEventCore {
	return {
		seq: e.seq,
		orderId: e.orderId,
		action: e.action,
		summary: e.summary,
		payload: e.payload,
		prevHash: e.prevHash,
		at: e.at,
	};
}

/**
 * Walk the chain in seq order and prove it is intact: contiguous sequence, each
 * event linking to the prior hash, and every hash recomputing to its stored
 * value. Returns the first break it finds, or ok through the full length.
 */
export async function verifyChain(events: LedgerRecord[]): Promise<VerifyResult> {
	const sorted = [...events].sort((a, b) => a.seq - b.seq);
	let prevHash = GENESIS_HASH;
	let expectedSeq = 1;
	for (const e of sorted) {
		if (e.seq !== expectedSeq) return { ok: false, brokenAtSeq: e.seq, reason: 'sequence gap' };
		if (e.prevHash !== prevHash) return { ok: false, brokenAtSeq: e.seq, reason: 'broken link' };
		if ((await hashEvent(coreOf(e))) !== e.hash)
			return { ok: false, brokenAtSeq: e.seq, reason: 'hash mismatch' };
		prevHash = e.hash;
		expectedSeq++;
	}
	return { ok: true, checkedThrough: sorted.length };
}

// ── Human-readable summaries — the Google-Docs-history surface ──────────────

/** "Added Beef Noodles" / "Added 3× Beef Noodles" — quantity shown only when >1. */
export function itemAddedSummary(item: { name: string; quantity: number }): string {
	return item.quantity > 1 ? `Added ${item.quantity}× ${item.name}` : `Added ${item.name}`;
}

/** Kitchen-stage transitions, in warm staff language. */
export function stageSummary(to: KitchenStage): string {
	switch (to) {
		case 'preparing':
			return 'Sent to the kitchen';
		case 'ready':
			return 'Ready to serve';
		case 'served':
			return 'Served to the table';
	}
}

/** "Submitted Q47 — 3 items" (pluralized). `orderNumber` is the formatted human number. */
export function submittedSummary(orderNumber: string, itemCount: number): string {
	return `Submitted ${orderNumber} — ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
}

/** "Paid 348 Kč by card" — `amountKc` is whole-crown units (the order total). */
export function paidSummary(amountKc: number, method = 'card'): string {
	return `Paid ${amountKc.toLocaleString('cs-CZ')} Kč by ${method}`;
}

/** "Cancelled — table walked out" — the reason is the staff-supplied note. */
export function cancelledSummary(reason: string): string {
	return `Cancelled — ${reason}`;
}

/** "Refunded 348 Kč — wrong order" — `amountKc` is whole-crown units. */
export function refundedSummary(amountKc: number, reason: string): string {
	return `Refunded ${amountKc.toLocaleString('cs-CZ')} Kč — ${reason}`;
}

// ── Reserve-and-prepay timeline lines — ride the same chain as money events ──

/** "Table held — 2026-08-10 18:30" — a reserve-and-prepay hold is placed. */
export function reservedSummary(slot: { date: string; time: string }): string {
	return `Table held — ${slot.date} ${slot.time}`;
}

/** "Reservation confirmed — 2026-08-10 18:30" — payment settled the booking. */
export function confirmedSummary(slot: { date: string; time: string }): string {
	return `Reservation confirmed — ${slot.date} ${slot.time}`;
}

/** "Reservation released — 2026-08-10 18:30" — held past TTL with no payment. */
export function releasedSummary(slot: { date: string; time: string }): string {
	return `Reservation released — ${slot.date} ${slot.time}`;
}
