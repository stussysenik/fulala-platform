import { describe, it, expect } from 'vitest';
import {
	derivePaymentStatus,
	outstandingMinor,
	isDuplicateReference,
	type PaymentRow,
} from './orderPayments';

const TOTAL = 25_000; // 250.00 Kč in haléř

const row = (over: Partial<PaymentRow> = {}): PaymentRow => ({
	tender: 'stripe',
	amount: TOTAL,
	reference: 'pi_1',
	actor: 'webhook',
	at: 1_000,
	...over,
});

describe('derivePaymentStatus', () => {
	it('an order with no payment rows is unpaid', () => {
		expect(derivePaymentStatus([], TOTAL)).toBe('unpaid');
	});

	it('a short payment is partial, not paid', () => {
		expect(derivePaymentStatus([row({ amount: 10_000 })], TOTAL)).toBe('partial');
	});

	it('an exact payment settles the bill', () => {
		expect(derivePaymentStatus([row()], TOTAL)).toBe('paid');
	});

	it('an over-payment (a tip, a rounded cash note) still settles it', () => {
		expect(derivePaymentStatus([row({ amount: 30_000 })], TOTAL)).toBe('paid');
	});

	it('two part-payments across different tenders add up to paid', () => {
		const rows = [
			row({ amount: 15_000, tender: 'cash', reference: 'cash_1' }),
			row({ amount: 10_000, tender: 'qerko', reference: 'qk_1' }),
		];
		expect(derivePaymentStatus(rows, TOTAL)).toBe('paid');
	});

	it('a refund row wins over everything before it', () => {
		const rows = [row(), row({ amount: -TOTAL, reference: 'rf_1' })];
		expect(derivePaymentStatus(rows, TOTAL)).toBe('refunded');
	});
});

describe('outstandingMinor', () => {
	it('is the whole total when nothing has been paid', () => {
		expect(outstandingMinor([], TOTAL)).toBe(TOTAL);
	});

	it('is the remainder after a part-payment', () => {
		expect(outstandingMinor([row({ amount: 10_000 })], TOTAL)).toBe(15_000);
	});

	it('never goes negative on an over-payment', () => {
		expect(outstandingMinor([row({ amount: 30_000 })], TOTAL)).toBe(0);
	});
});

describe('isDuplicateReference', () => {
	it('a redelivered webhook is recognised by its PaymentIntent id', () => {
		expect(isDuplicateReference([row()], 'pi_1')).toBe(true);
	});

	it('a genuinely new payment is not a duplicate', () => {
		expect(isDuplicateReference([row()], 'pi_2')).toBe(false);
	});
});
