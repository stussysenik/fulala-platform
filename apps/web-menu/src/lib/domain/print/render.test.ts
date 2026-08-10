import { describe, it, expect } from 'vitest';
import {
	renderKitchenTicket,
	renderReceipt,
	fmtMoney,
	type KitchenTicket,
	type ReceiptOrder,
	PAPER,
} from './render';

// Default only when the field is `undefined` — `??` would swallow the explicit nulls the
// renderer must handle, so these read the concrete value and fall back per-field.
const n = <K extends keyof KitchenTicket>(p: Partial<KitchenTicket>, k: K, d: KitchenTicket[K]) =>
	(p[k] === undefined ? d : p[k]) as KitchenTicket[K];
const r = <K extends keyof ReceiptOrder>(p: Partial<ReceiptOrder>, k: K, d: ReceiptOrder[K]) =>
	(p[k] === undefined ? d : p[k]) as ReceiptOrder[K];

function ticket(p: Partial<KitchenTicket>): KitchenTicket {
	return {
		orderId: 'o1',
		orderNumber: n(p, 'orderNumber', 'Q7'),
		tableNumber: n(p, 'tableNumber', '3'),
		orderType: p.orderType ?? 'dine_in',
		fulfilment: p.fulfilment ?? 'eat_in',
		items: p.items ?? [{ name: 'Kure na kari', quantity: 2, note: null }],
		dailyNumber: p.dailyNumber ?? 7,
		createdAt: p.createdAt ?? 0,
	};
}

function receipt(p: Partial<ReceiptOrder>): ReceiptOrder {
	return {
		orderId: 'o1',
		orderNumber: r(p, 'orderNumber', 'Q7'),
		tableNumber: r(p, 'tableNumber', '3'),
		items: p.items ?? [{ name: 'Kure na kari', quantity: 2 }],
		tender: p.tender ?? 'stripe',
		total: p.total ?? 36000, // 360,00 Kč in haléř
		currency: p.currency ?? 'CZK',
		paidAt: p.paidAt ?? 1_700_000_000_000,
	};
}

const widthOf = (s: string) => s.split('\n').reduce((m, l) => Math.max(m, l.length), 0);
const linesWithin = (s: string, w: number) => s.split('\n').every((l) => l.length <= w);

describe('renderKitchenTicket', () => {
	it('fits the width at 40 and 32 cols', () => {
		const out40 = renderKitchenTicket(ticket({}), { width: PAPER.kitchen });
		const out32 = renderKitchenTicket(ticket({}), { width: PAPER.receipt });
		expect(linesWithin(out40, 40)).toBe(true);
		expect(linesWithin(out32, 32)).toBe(true);
	});

	it('carries the order number and table in the header', () => {
		const out = renderKitchenTicket(ticket({ orderNumber: 'Q42', tableNumber: '11' }), { width: 40 });
		expect(out).toContain('Q42');
		expect(out).toContain('T11');
	});

	it('renders a missing order number and table as placeholders', () => {
		const out = renderKitchenTicket(ticket({ orderNumber: null, tableNumber: null, orderType: 'delivery' }), { width: 40 });
		expect(out).toContain('----');
		expect(out).toContain('DELIVERY');
	});

	it('renders items in a qty×name column and the per-line note beneath', () => {
		const out = renderKitchenTicket(
			ticket({ items: [{ name: 'Kure na kari', quantity: 2, note: 'no peanuts' }] }),
			{ width: 40 },
		);
		expect(out).toContain('  2× Kure na kari'); // qty col is 5 wide → "  2× "
		expect(out).toContain('no peanuts');
		// the indented note must keep every line within width
		expect(linesWithin(out, 40)).toBe(true);
	});

	it('truncates a long item name to one line, never wraps', () => {
		const long = 'Velmi dlouhý český název jídla který přesahuje šířku';
		const out = renderKitchenTicket(ticket({ items: [{ name: long, quantity: 1, note: null }] }), { width: 40 });
		expect(linesWithin(out, 40)).toBe(true);
		const nameLine = out.split('\n').find((l) => l.includes('×'))!;
		expect(nameLine.length).toBeLessThanOrEqual(40);
		// truncation marker sits at the width edge
		expect(nameLine.endsWith('…')).toBe(true);
	});
});

describe('renderReceipt', () => {
	it('fits the width at 32 and 40 cols', () => {
		expect(linesWithin(renderReceipt(receipt({}), { width: 32 }), 32)).toBe(true);
		expect(linesWithin(renderReceipt(receipt({}), { width: 40 }), 40)).toBe(true);
	});

	it('carries the tender and the folded total', () => {
		const out = renderReceipt(receipt({ tender: 'cash', total: 18000 }), { width: 32 });
		expect(out).toContain('cash');
		expect(out).toContain('180,00 CZK');
	});

	it('renders a negative (refund) total with a minus sign', () => {
		expect(fmtMoney(-18000, 'CZK')).toBe('-180,00 CZK');
	});

	it('pads the tender/total rows to the width (right-aligned value)', () => {
		const out = renderReceipt(receipt({}), { width: 32 });
		const totalLine = out.split('\n').find((l) => l.includes('Total'))!;
		expect(totalLine.length).toBe(32);
	});
});

describe('fmtMoney', () => {
	it('formats minor units into comma-decimal CZK', () => {
		expect(fmtMoney(36000, 'CZK')).toBe('360,00 CZK');
		expect(fmtMoney(500, 'CZK')).toBe('5,00 CZK');
		expect(fmtMoney(0, 'CZK')).toBe('0,00 CZK');
	});
});
