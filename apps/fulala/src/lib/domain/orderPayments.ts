/**
 * Payment status is DERIVED, never stored as truth.
 *
 * The `orderPayments` table is the record of what actually happened: one row
 * per settlement event, each keyed by the rail's own reference (Stripe
 * PaymentIntent id, Qerko payment id, staff cash receipt id). Whether an order
 * is paid is the *fold* of those rows against the order total — the same way
 * order state is the fold of the ledger (D5). That is why a duplicate webhook
 * delivery cannot double-pay an order: the row is deduped on `reference`
 * before it is ever written, and the fold is a sum, not a flag flip.
 *
 * Nothing in this module branches on which tender was used. A paid order is
 * paid (CANON §tenders).
 */

export type Tender = 'stripe' | 'qerko' | 'cash';

export const TENDERS: readonly Tender[] = ['stripe', 'qerko', 'cash'];

export interface PaymentRow {
	tender: Tender;
	/** Minor units (haléř). Negative for a refund — the fold sums signed amounts. */
	amount: number;
	reference: string;
	actor: string;
	at: number;
}

export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded';

/**
 * `refunded` wins over `paid`: once money has gone back, that is the headline
 * fact about the order regardless of what came before. `partial` is a real
 * state for a split bill mid-settlement, and it is NOT `paid` — the kitchen's
 * pay-before-prepare gate must refuse it.
 */
export function derivePaymentStatus(
	rows: readonly PaymentRow[],
	totalMinor: number
): PaymentStatus {
	if (rows.length === 0) return 'unpaid';
	if (rows.some((r) => r.amount < 0)) return 'refunded';

	const settled = rows.reduce((sum, r) => sum + r.amount, 0);
	if (settled <= 0) return 'unpaid';
	// Over-payment (a tip folded into the charge, or a rounded cash note) still
	// settles the bill — the comparison is >=, never ===.
	return settled >= totalMinor ? 'paid' : 'partial';
}

/** What is still owed, floored at zero. Drives the "pay the rest" control. */
export function outstandingMinor(
	rows: readonly PaymentRow[],
	totalMinor: number
): number {
	const settled = rows.reduce((sum, r) => sum + Math.max(0, r.amount), 0);
	return Math.max(0, totalMinor - settled);
}

/**
 * Idempotency gate for the webhook path. Convex has no unique constraint, so
 * the mutation reads `by_reference` first and calls this; a redelivered Stripe
 * event finds its own row and writes nothing.
 */
export function isDuplicateReference(
	rows: readonly PaymentRow[],
	reference: string
): boolean {
	return rows.some((r) => r.reference === reference);
}
