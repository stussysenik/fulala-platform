import { describe, it, expect } from 'vitest';
import { computeTaxReport, assertReconciliation, type TaxOrder, type TaxPayment } from './report';
import type { Tender } from '../orderPayments';

function order(p: Partial<TaxOrder> & { orderId: string }): TaxOrder {
	return {
		orderType: p.orderType ?? 'dine_in',
		subtotal: p.subtotal ?? 1000,
		tax: p.tax ?? 120,
		total: p.total ?? 1120,
		status: p.status ?? 'completed',
		paidAt: p.paidAt ?? 1_700_000_000_000,
		refundedAt: p.refundedAt ?? null,
		dayKey: p.dayKey ?? '2026-08-01',
		...p,
	};
}

function pay(p: Partial<TaxPayment> & { orderId: string; tender?: Tender }): TaxPayment {
	const { orderId, tender, amount, at } = p;
	return { orderId, tender: tender ?? 'stripe', amount: amount ?? 1120, at: at ?? 1_700_000_000_000 };
}

const period = { from: '2026-08-01', to: '2026-08-31' };

describe('computeTaxReport — per-day net/vat/gross (inclusive VAT)', () => {
	it('sums net/vat/gross per day and holds net+vat===gross', () => {
		const r = computeTaxReport({
			orders: [
				order({ orderId: 'a', total: 1120, tax: 120, subtotal: 1000 }),
				order({ orderId: 'b', total: 1120, tax: 120, subtotal: 1000 }),
			],
			payments: [
				pay({ orderId: 'a', amount: 1120 }),
				pay({ orderId: 'b', amount: 1120 }),
			],
			period,
		});
		const day = r.days[0];
		expect(day.net).toBe(2000);
		expect(day.vat).toBe(240);
		expect(day.gross).toBe(2240);
		expect(day.net + day.vat).toBe(day.gross);
	});

	it('never re-derives VAT — uses stored tax even when it would drift', () => {
		// gross 100 with a stored tax of 15 (not 12% of anything) — report uses 15.
		const r = computeTaxReport({
			orders: [order({ orderId: 'a', total: 100, tax: 15, subtotal: 85 })],
			payments: [pay({ orderId: 'a', amount: 100 })],
			period,
		});
		expect(r.days[0].vat).toBe(15);
		expect(r.days[0].net + r.days[0].vat).toBe(r.days[0].gross);
	});
});

describe('computeTaxReport — refunds are isolated, not silently netted', () => {
	it('keeps gross as the paid amount; refund goes to refunds bucket', () => {
		const r = computeTaxReport({
			orders: [
				order({ orderId: 'paid', total: 1120, tax: 120, subtotal: 1000 }),
				order({ orderId: 'ref', total: 1120, tax: 120, subtotal: 1000, refundedAt: 1_700_000_001_000 }),
			],
			payments: [
				pay({ orderId: 'paid', amount: 1120 }),
				pay({ orderId: 'ref', amount: 1120 }),
			],
			period,
		});
		expect(r.totals.gross).toBe(1120);
		expect(r.refunds.gross).toBe(1120);
		expect(r.refunds.count).toBe(1);
		expect(r.totals.orderCount).toBe(1);
	});

	it('a negative payment sum also isolates the order as a refund', () => {
		const r = computeTaxReport({
			orders: [order({ orderId: 'a', total: 500, tax: 53, subtotal: 447 })],
			payments: [pay({ orderId: 'a', amount: -500 })],
			period,
		});
		expect(r.totals.gross).toBe(0);
		expect(r.refunds.gross).toBe(500);
	});
});

describe('computeTaxReport — byTender signed sums', () => {
	it('sums signed amounts per tender; a refund reduces its own tender', () => {
		const r = computeTaxReport({
			orders: [
				order({ orderId: 's', total: 1120, tax: 120, subtotal: 1000 }),
				order({ orderId: 'c', total: 500, tax: 53, subtotal: 447 }),
				order({ orderId: 'sr', total: 200, tax: 21, subtotal: 179 }),
			],
			payments: [
				pay({ orderId: 's', amount: 1120, tender: 'stripe' }),
				pay({ orderId: 'c', amount: 500, tender: 'cash' }),
				pay({ orderId: 'sr', amount: -200, tender: 'stripe' }),
			],
			period,
		});
		expect(r.byTender.stripe.gross).toBe(920);
		expect(r.byTender.cash.gross).toBe(500);
		expect(r.byTender.qerko.gross).toBe(0);
	});
});

describe('computeTaxReport — byOrderType count + sum', () => {
	it('counts and sums gross per order type', () => {
		const r = computeTaxReport({
			orders: [
				order({ orderId: 'a', orderType: 'dine_in', total: 1000, tax: 107, subtotal: 893 }),
				order({ orderId: 'b', orderType: 'dine_in', total: 500, tax: 53, subtotal: 447 }),
				order({ orderId: 'c', orderType: 'delivery', total: 800, tax: 86, subtotal: 714 }),
			],
			payments: [
				pay({ orderId: 'a', amount: 1000 }),
				pay({ orderId: 'b', amount: 500 }),
				pay({ orderId: 'c', amount: 800 }),
			],
			period,
		});
		expect(r.byOrderType.dine_in).toEqual({ count: 2, net: 1340, vat: 160, gross: 1500 });
		expect(r.byOrderType.delivery).toEqual({ count: 1, net: 714, vat: 86, gross: 800 });
		expect(r.byOrderType.preorder).toEqual({ count: 0, net: 0, vat: 0, gross: 0 });
		expect(r.byOrderType.retail).toEqual({ count: 0, net: 0, vat: 0, gross: 0 });
	});
});

describe('computeTaxReport — period bounds (inclusive, Prague day)', () => {
	it('includes both endpoints and excludes days outside', () => {
		const r = computeTaxReport({
			orders: [
				order({ orderId: 'in1', dayKey: '2026-08-01', total: 100, tax: 11, subtotal: 89 }),
				order({ orderId: 'in2', dayKey: '2026-08-03', total: 200, tax: 21, subtotal: 179 }),
				order({ orderId: 'outBefore', dayKey: '2026-07-31', total: 999, tax: 107, subtotal: 892 }),
				order({ orderId: 'outAfter', dayKey: '2026-08-04', total: 999, tax: 107, subtotal: 892 }),
			],
			payments: [
				pay({ orderId: 'in1', amount: 100 }),
				pay({ orderId: 'in2', amount: 200 }),
				pay({ orderId: 'outBefore', amount: 999 }),
				pay({ orderId: 'outAfter', amount: 999 }),
			],
			period: { from: '2026-08-01', to: '2026-08-03' },
		});
		expect(r.totals.gross).toBe(300);
		expect(r.totals.orderCount).toBe(2);
		expect(r.days.map((d) => d.dayKey)).toEqual(['2026-08-01', '2026-08-03']);
	});
});

describe('computeTaxReport — cancelled orders excluded', () => {
	it('drops cancelled orders entirely', () => {
		const r = computeTaxReport({
			orders: [
				order({ orderId: 'paid', total: 1000, tax: 107, subtotal: 893 }),
				order({ orderId: 'cancelled', status: 'cancelled', total: 500, tax: 53, subtotal: 447 }),
			],
			payments: [pay({ orderId: 'paid', amount: 1000 }), pay({ orderId: 'cancelled', amount: 500 })],
			period,
		});
		expect(r.totals.gross).toBe(1000);
		expect(r.totals.orderCount).toBe(1);
	});
});

describe('computeTaxReport — empty / single / multi-day', () => {
	it('empty period is zeroes and nulls-safe, never throws', () => {
		const r = computeTaxReport({ orders: [], payments: [], period });
		expect(r.totals).toEqual({ net: 0, vat: 0, gross: 0, orderCount: 0 });
		expect(r.days).toEqual([]);
		expect(r.refunds).toEqual({ count: 0, net: 0, vat: 0, gross: 0 });
	});

	it('single-order day', () => {
		const r = computeTaxReport({
			orders: [order({ orderId: 'a', total: 500, tax: 53, subtotal: 447 })],
			payments: [pay({ orderId: 'a', amount: 500 })],
			period,
		});
		expect(r.totals.gross).toBe(500);
		expect(r.totals.orderCount).toBe(1);
	});

	it('multi-day totals roll up across days', () => {
		const r = computeTaxReport({
			orders: [
				order({ orderId: 'a', dayKey: '2026-08-01', total: 100, tax: 11, subtotal: 89 }),
				order({ orderId: 'b', dayKey: '2026-08-02', total: 200, tax: 21, subtotal: 179 }),
				order({ orderId: 'c', dayKey: '2026-08-03', total: 300, tax: 32, subtotal: 268 }),
			],
			payments: [
				pay({ orderId: 'a', amount: 100 }),
				pay({ orderId: 'b', amount: 200 }),
				pay({ orderId: 'c', amount: 300 }),
			],
			period: { from: '2026-08-01', to: '2026-08-03' },
		});
		expect(r.totals.gross).toBe(600);
		expect(r.totals.orderCount).toBe(3);
		expect(r.days).toHaveLength(3);
	});
});

describe('assertReconciliation', () => {
	it('delta 0 for balanced input', () => {
		const r = computeTaxReport({
			orders: [
				order({ orderId: 'a', total: 1120, tax: 120, subtotal: 1000 }),
				order({ orderId: 'b', total: 500, tax: 53, subtotal: 447 }),
			],
			payments: [pay({ orderId: 'a', amount: 1120 }), pay({ orderId: 'b', amount: 500 })],
			period,
		});
		const rec = assertReconciliation(r);
		expect(rec.totals.delta).toBe(0);
		for (const d of rec.days) expect(d.delta).toBe(0);
	});

	it('surfaces a mismatch (stored tax does not reconcile)', () => {
		const r = computeTaxReport({
			// subtotal 100 + tax 10 != total 200 → delta = 100+10-200 = -90
			orders: [order({ orderId: 'a', total: 200, tax: 10, subtotal: 100 })],
			payments: [pay({ orderId: 'a', amount: 200 })],
			period,
		});
		expect(assertReconciliation(r).totals.delta).toBe(-90);
	});
});
