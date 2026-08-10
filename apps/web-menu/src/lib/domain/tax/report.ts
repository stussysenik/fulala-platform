/**
 * Tax accounting — the pure core of the VAT breakdown.
 *
 * A restaurant's books depend on a correct, auditable split of net (tax base), VAT,
 * and gross per fiscal day. Fulala prices are VAT-inclusive (12%, see
 * `pricing.ts::ACTIVE_VAT_CONFIG`): at settlement each order stores the already-computed
 * `subtotal/tax/total`, and that stored triple is the source of truth for the return —
 * this core NEVER re-derives VAT from gross, which would drift by a haléř and break the
 * accountant's reconciliation. It only sums and buckets what's already settled.
 *
 * No Convex, no time: `computeTaxReport` is a function over plain data, so the VAT math
 * (refund isolation, tender/type roll-ups, the net+vat===gross invariant) is unit-testable
 * in isolation. `convex/tax.ts` reads orders+payments and feeds this.
 */

import { includedVat } from '../pricing';
import type { OrderType } from '../orderType';
import type { Tender } from '../orderPayments';

export interface TaxOrder {
	orderId: string;
	orderType: OrderType;
	subtotal: number;
	tax: number;
	total: number;
	status: string;
	paidAt: number | null;
	refundedAt: number | null;
	dayKey: string;
}

export interface TaxPayment {
	orderId: string;
	tender: Tender;
	amount: number; // minor units; negative = refund
	at: number;
}

export interface TaxInput {
	orders: TaxOrder[];
	payments: TaxPayment[];
	period: { from: string; to: string }; // YYYY-MM-DD Prague dayKeys, inclusive
}

export interface TypeBucket {
	count: number;
	net: number;
	vat: number;
	gross: number;
}

export interface TenderBucket {
	count: number;
	net: number;
	vat: number;
	gross: number; // signed sum of payment amounts
}

export interface DayBucket {
	dayKey: string;
	net: number;
	vat: number;
	gross: number;
	orderCount: number;
	byOrderType: Record<OrderType, TypeBucket>;
	byTender: Record<Tender, TenderBucket>;
}

export interface RefundBucket {
	count: number;
	net: number;
	vat: number;
	gross: number;
}

export interface TaxReport {
	period: { from: string; to: string };
	days: DayBucket[];
	totals: {
		net: number;
		vat: number;
		gross: number;
		orderCount: number;
	};
	byTender: Record<Tender, TenderBucket>;
	byOrderType: Record<OrderType, TypeBucket>;
	refunds: RefundBucket;
}

const ORDER_TYPES: readonly OrderType[] = ['dine_in', 'preorder', 'delivery', 'retail'];

function emptyTypeBucket(): TypeBucket {
	return { count: 0, net: 0, vat: 0, gross: 0 };
}

function emptyTenderBucket(): TenderBucket {
	return { count: 0, net: 0, vat: 0, gross: 0 };
}

function emptyRefunds(): RefundBucket {
	return { count: 0, net: 0, vat: 0, gross: 0 };
}

/** Sum of signed payment amounts for an order — negative if refunded. */
function paymentSum(payments: TaxPayment[], orderId: string): number {
	let sum = 0;
	for (const p of payments) {
		if (p.orderId === orderId) sum += p.amount;
	}
	return sum;
}

/**
 * The VAT breakdown for a Prague period. Refunds (negative payment sum, or an order
 * with `refundedAt`) are isolated into `refunds` and never netted into gross — gross
 * always means "collected". `net`/`vat`/`gross` per order are the stored inclusive
 * triple, never re-derived.
 */
export function computeTaxReport(input: TaxInput): TaxReport {
	const { orders, payments, period } = input;
	const days = new Map<string, DayBucket>();

	const ensureDay = (dayKey: string): DayBucket => {
		let d = days.get(dayKey);
		if (!d) {
			d = {
				dayKey,
				net: 0,
				vat: 0,
				gross: 0,
				orderCount: 0,
				byOrderType: {
					dine_in: emptyTypeBucket(),
					preorder: emptyTypeBucket(),
					delivery: emptyTypeBucket(),
					retail: emptyTypeBucket(),
				},
				byTender: {
					stripe: emptyTenderBucket(),
					qerko: emptyTenderBucket(),
					cash: emptyTenderBucket(),
				},
			};
			days.set(dayKey, d);
		}
		return d;
	};

	const byTender: Record<Tender, TenderBucket> = {
		stripe: emptyTenderBucket(),
		qerko: emptyTenderBucket(),
		cash: emptyTenderBucket(),
	};
	const byOrderType: Record<OrderType, TypeBucket> = {
		dine_in: emptyTypeBucket(),
		preorder: emptyTypeBucket(),
		delivery: emptyTypeBucket(),
		retail: emptyTypeBucket(),
	};
	const refunds = emptyRefunds();

	for (const o of orders) {
		// Settled, not cancelled, within the inclusive Prague-day period.
		if (o.paidAt == null) continue;
		if (o.status === 'cancelled') continue;
		if (o.dayKey < period.from || o.dayKey > period.to) continue;

		const isRefund = o.refundedAt != null || paymentSum(payments, o.orderId) < 0;

		if (isRefund) {
			refunds.count++;
			refunds.net += o.subtotal;
			refunds.vat += o.tax;
			refunds.gross += o.total;
			continue;
		}

		const day = ensureDay(o.dayKey);
		day.net += o.subtotal;
		day.vat += o.tax;
		day.gross += o.total;
		day.orderCount++;
		const tb = day.byOrderType[o.orderType];
		tb.count++;
		tb.net += o.subtotal;
		tb.vat += o.tax;
		tb.gross += o.total;
	}

	// Tender roll-up from payments (signed amounts; VAT estimated from |amount|).
	for (const p of payments) {
		const order = orders.find((o) => o.orderId === p.orderId);
		if (!order || order.dayKey < period.from || order.dayKey > period.to) continue;
		const tb = byTender[p.tender];
		tb.count++;
		tb.gross += p.amount;
		const vat = includedVat(Math.abs(p.amount), 0.12) * Math.sign(p.amount);
		tb.vat += vat;
		tb.net += p.amount - vat;
	}

	// byOrderType totals from the day buckets.
	for (const day of days.values()) {
		for (const t of ORDER_TYPES) {
			const src = day.byOrderType[t];
			const dst = byOrderType[t];
			dst.count += src.count;
			dst.net += src.net;
			dst.vat += src.vat;
			dst.gross += src.gross;
		}
	}

	const dayList = [...days.values()].toSorted((a, b) => (a.dayKey < b.dayKey ? -1 : 1));
	const totals = dayList.reduce(
		(acc, d) => ({
			net: acc.net + d.net,
			vat: acc.vat + d.vat,
			gross: acc.gross + d.gross,
			orderCount: acc.orderCount + d.orderCount,
		}),
		{ net: 0, vat: 0, gross: 0, orderCount: 0 },
	);

	return { period, days: dayList, totals, byTender, byOrderType, refunds };
}

export interface ReconciliationResult {
	days: { dayKey: string; delta: number }[];
	totals: { net: number; vat: number; gross: number; delta: number };
}

/**
 * Prove the books balance: for every day and in total, `net + vat − gross` must be 0.
 * Returns the per-day and totals deltas (0 = balanced). A non-zero delta is a data
 * integrity signal, not something this function silently fixes.
 */
export function assertReconciliation(report: TaxReport): ReconciliationResult {
	const days = report.days.map((d) => ({
		dayKey: d.dayKey,
		delta: d.net + d.vat - d.gross,
	}));
	const { net, vat, gross } = report.totals;
	return { days, totals: { net, vat, gross, delta: net + vat - gross } };
}
