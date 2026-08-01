import { describe, it, expect } from 'vitest';
import {
	DEFAULT_FULFILMENT,
	validateOrderShape,
	kitchenHoldState,
	requiresPaymentBeforePrepare,
	heldForPayment,
	type OrderShapeInput,
} from './orderType';

/** A dine-in order that satisfies every rule — the base every case mutates. */
const dineIn: OrderShapeInput = {
	orderType: 'dine_in',
	tableId: 'tbl_7',
	createdAt: 1_000,
};

describe('DEFAULT_FULFILMENT', () => {
	it('seats dine_in guests in the room', () => {
		expect(DEFAULT_FULFILMENT.dine_in).toBe('eat_in');
	});

	it('defaults delivery and retail to takeaway', () => {
		expect(DEFAULT_FULFILMENT.delivery).toBe('takeaway');
		expect(DEFAULT_FULFILMENT.retail).toBe('takeaway');
	});

	it('defaults preorder to eat_in — the guest may still choose takeaway', () => {
		expect(DEFAULT_FULFILMENT.preorder).toBe('eat_in');
	});
});

describe('validateOrderShape — dine_in', () => {
	it('accepts a table-bound order and makes it due now', () => {
		const result = validateOrderShape(dineIn);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value.dueAt).toBe(1_000);
		expect(result.value.fulfilment).toBe('eat_in');
	});

	it('rejects a dine_in order with no table, naming the field', () => {
		const result = validateOrderShape({ ...dineIn, tableId: undefined });
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.field).toBe('tableId');
		expect(result.error.code).toBe('missing_field');
	});

	it('ignores a dueAt supplied by the client — dine_in is always due now', () => {
		const result = validateOrderShape({ ...dineIn, dueAt: 9_999_999 });
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value.dueAt).toBe(1_000);
	});
});

describe('validateOrderShape — preorder', () => {
	const preorder: OrderShapeInput = {
		orderType: 'preorder',
		createdAt: 1_000,
		dueAt: 2_000,
		contact: { name: 'Jana' },
	};

	it('accepts a slot in the future with a contact', () => {
		const result = validateOrderShape(preorder);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value.dueAt).toBe(2_000);
	});

	it('rejects a preorder with no dueAt', () => {
		const result = validateOrderShape({ ...preorder, dueAt: undefined });
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.field).toBe('dueAt');
	});

	it('rejects a preorder due before it was created', () => {
		const result = validateOrderShape({ ...preorder, dueAt: 999 });
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.field).toBe('dueAt');
		expect(result.error.code).toBe('due_in_past');
	});

	it('rejects a preorder with no contact', () => {
		const result = validateOrderShape({ ...preorder, contact: undefined });
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.field).toBe('contact');
	});

	it('honours an explicit takeaway choice', () => {
		const result = validateOrderShape({ ...preorder, fulfilment: 'takeaway' });
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value.fulfilment).toBe('takeaway');
	});
});

describe('validateOrderShape — delivery', () => {
	const delivery: OrderShapeInput = {
		orderType: 'delivery',
		createdAt: 1_000,
		dueAt: 2_000,
		contact: { name: 'Jana', phone: '+420700000000' },
		address: { line1: 'Karlova 1', city: 'Praha', postcode: '11000' },
	};

	it('accepts an addressed order and forces takeaway', () => {
		const result = validateOrderShape(delivery);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value.fulfilment).toBe('takeaway');
	});

	it('refuses to let delivery be eaten in, even if asked', () => {
		const result = validateOrderShape({ ...delivery, fulfilment: 'eat_in' });
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.field).toBe('fulfilment');
		expect(result.error.code).toBe('illegal_value');
	});

	it('rejects a delivery with no address', () => {
		const result = validateOrderShape({ ...delivery, address: undefined });
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.field).toBe('address');
	});

	it('rejects a delivery with no phone — a courier must be able to call', () => {
		const result = validateOrderShape({
			...delivery,
			contact: { name: 'Jana' },
		});
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.field).toBe('contact.phone');
	});
});

describe('validateOrderShape — retail', () => {
	const retail: OrderShapeInput = {
		orderType: 'retail',
		createdAt: 1_000,
		contact: { name: 'Jana' },
	};

	it('accepts a counter pickup and defaults it to takeaway, due now', () => {
		const result = validateOrderShape(retail);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value.fulfilment).toBe('takeaway');
		expect(result.value.dueAt).toBe(1_000);
	});

	it('accepts a retail collection scheduled for later', () => {
		const result = validateOrderShape({ ...retail, dueAt: 5_000 });
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value.dueAt).toBe(5_000);
	});

	it('rejects an unknown order type', () => {
		const result = validateOrderShape({
			...retail,
			orderType: 'catering' as never,
		});
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error.field).toBe('orderType');
	});
});

describe('kitchenHoldState', () => {
	const LEAD = 45;
	const MIN = 60_000;

	it('queues an order due now', () => {
		expect(kitchenHoldState(0, 0, LEAD)).toBe('queued');
	});

	it('holds a preorder due in six hours', () => {
		expect(kitchenHoldState(6 * 60 * MIN, 0, LEAD)).toBe('held');
	});

	it('releases it the moment it enters the lead window', () => {
		expect(kitchenHoldState(LEAD * MIN, 0, LEAD)).toBe('queued');
		expect(kitchenHoldState(LEAD * MIN + 1, 0, LEAD)).toBe('held');
	});

	it('flags an order past its due time as overdue', () => {
		expect(kitchenHoldState(0, 1, LEAD)).toBe('overdue');
	});
});

describe('requiresPaymentBeforePrepare', () => {
	it('exempts dine_in — the guest settles after eating', () => {
		expect(requiresPaymentBeforePrepare('dine_in')).toBe(false);
	});

	it('requires payment up front for every remote order type', () => {
		expect(requiresPaymentBeforePrepare('preorder')).toBe(true);
		expect(requiresPaymentBeforePrepare('delivery')).toBe(true);
		expect(requiresPaymentBeforePrepare('retail')).toBe(true);
	});
});

describe('heldForPayment', () => {
	it('never holds a dine_in order, whatever the money has done', () => {
		expect(heldForPayment('dine_in', 'unpaid')).toBe(false);
		expect(heldForPayment('dine_in', 'partial')).toBe(false);
		expect(heldForPayment('dine_in', 'refunded')).toBe(false);
	});

	it('holds a prepaid type until the money is fully in', () => {
		expect(heldForPayment('preorder', 'unpaid')).toBe(true);
		expect(heldForPayment('delivery', 'partial')).toBe(true);
		expect(heldForPayment('retail', 'refunded')).toBe(true);
	});

	it('releases a prepaid type the moment it reads paid', () => {
		expect(heldForPayment('preorder', 'paid')).toBe(false);
		expect(heldForPayment('delivery', 'paid')).toBe(false);
		expect(heldForPayment('retail', 'paid')).toBe(false);
	});
});
