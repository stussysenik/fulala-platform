import { describe, it, expect } from 'vitest';
import {
	initModel,
	update,
	foldEvents,
	type TeaModel,
	type TeaMsg,
	type TeaEvent,
} from './tea';

describe('TEA (The Elm Architecture) & Event-Sourcing Domain Engine', () => {
	it('initializes with a clean, empty model', () => {
		const model = initModel();
		expect(model.orders).toEqual([]);
		expect(model.menuItems).toEqual([]);
		expect(model.galleryItems).toEqual([]);
		expect(model.staffUsers).toEqual([]);
		expect(model.dailySnapshots).toEqual([]);
		expect(model.canvasDesigns).toEqual([]);
		expect(model.version).toBe(0);
	});

	it('applies OrderCreated and OrderSubmitted msgs deterministically', () => {
		let model = initModel();

		model = update(model, {
			type: 'OrderCreated',
			orderId: 'ord-101',
			sessionId: 'sess-abc',
			orderType: 'dine_in',
			fulfilment: 'eat_in',
			tableNumber: 'Table 4',
			dueAt: 1771000000000,
			timestamp: 1771000000000,
		});

		expect(model.orders.length).toBe(1);
		expect(model.orders[0].id).toBe('ord-101');
		expect(model.orders[0].status).toBe('active');
		expect(model.orders[0].tableNumber).toBe('Table 4');

		model = update(model, {
			type: 'ItemAdded',
			orderId: 'ord-101',
			menuItemId: 'item-dumplings',
			name: 'Pork Dumplings',
			quantity: 2,
			unitPrice: 180,
			timestamp: 1771000005000,
		});

		expect(model.orders[0].items.length).toBe(1);
		expect(model.orders[0].items[0].quantity).toBe(2);
		expect(model.orders[0].subtotal).toBe(360);
		expect(model.orders[0].total).toBe(360);

		model = update(model, {
			type: 'OrderSubmitted',
			orderId: 'ord-101',
			dailyNumber: 42,
			dayKey: '2026-02-14',
			timestamp: 1771000010000,
		});

		expect(model.orders[0].status).toBe('submitted');
		expect(model.orders[0].dailyNumber).toBe(42);
		expect(model.orders[0].dayKey).toBe('2026-02-14');
	});

	it('processes KDS advancement, payments and refunds through pure transitions', () => {
		let model = initModel();

		model = update(model, {
			type: 'OrderCreated',
			orderId: 'ord-202',
			sessionId: 'sess-pre',
			orderType: 'preorder',
			fulfilment: 'takeaway',
			dueAt: 1771050000000,
			timestamp: 1771000000000,
		});

		model = update(model, {
			type: 'ItemAdded',
			orderId: 'ord-202',
			menuItemId: 'item-beef-noodles',
			name: 'Braised Beef Noodles',
			quantity: 1,
			unitPrice: 240,
			timestamp: 1771000001000,
		});

		model = update(model, {
			type: 'OrderSubmitted',
			orderId: 'ord-202',
			dailyNumber: 1,
			dayKey: '2026-02-15',
			timestamp: 1771000002000,
		});

		// Paid
		model = update(model, {
			type: 'OrderPaid',
			orderId: 'ord-202',
			tender: 'stripe',
			amount: 24000,
			reference: 'pi_test_123',
			actor: 'webhook',
			timestamp: 1771000003000,
		});

		expect(model.orders[0].paymentStatus).toBe('paid');
		expect(model.orders[0].payments.length).toBe(1);

		// Kitchen advances
		model = update(model, {
			type: 'KdsAdvanced',
			orderId: 'ord-202',
			fromStatus: 'submitted',
			toStatus: 'preparing',
			timestamp: 1771000020000,
		});
		expect(model.orders[0].kdsStatus).toBe('preparing');

		model = update(model, {
			type: 'KdsAdvanced',
			orderId: 'ord-202',
			fromStatus: 'preparing',
			toStatus: 'ready',
			timestamp: 1771000040000,
		});
		expect(model.orders[0].kdsStatus).toBe('ready');

		// Complete
		model = update(model, {
			type: 'OrderCompleted',
			orderId: 'ord-202',
			timestamp: 1771000060000,
		});
		expect(model.orders[0].status).toBe('completed');
		expect(model.orders[0].kdsStatus).toBe('served');
	});

	it('folds full event history into the exact same state as incremental updates', () => {
		const events: TeaEvent[] = [
			{
				type: 'OrderCreated',
				orderId: 'ord-300',
				sessionId: 's-300',
				orderType: 'retail',
				fulfilment: 'takeaway',
				dueAt: 1771100000000,
				timestamp: 1771100000000,
			},
			{
				type: 'ItemAdded',
				orderId: 'ord-300',
				menuItemId: 'item-frozen-dumplings',
				name: 'Frozen Pork Dumplings 20ks',
				quantity: 3,
				unitPrice: 320,
				timestamp: 1771100001000,
			},
			{
				type: 'OrderSubmitted',
				orderId: 'ord-300',
				dailyNumber: 5,
				dayKey: '2026-02-16',
				timestamp: 1771100002000,
			},
			{
				type: 'OrderPaid',
				orderId: 'ord-300',
				tender: 'cash',
				amount: 96000,
				reference: 'rec-005',
				actor: 'manager',
				timestamp: 1771100003000,
			},
		];

		const folded = foldEvents(initModel(), events);
		expect(folded.orders.length).toBe(1);
		expect(folded.orders[0].total).toBe(960);
		expect(folded.orders[0].paymentStatus).toBe('paid');
		expect(folded.version).toBe(4);
	});

	it('manages staff credential issuance and role updates in TEA model', () => {
		let model = initModel();

		model = update(model, {
			type: 'StaffCreated',
			userId: 'user-waiter-1',
			email: 'waiter@fulala.cz',
			name: 'Petr Novák',
			role: 'waiter',
			tempPasswordIssued: 'fulala-lotus-2026',
			timestamp: 1771000000000,
		});

		expect(model.staffUsers.length).toBe(1);
		expect(model.staffUsers[0].name).toBe('Petr Novák');
		expect(model.staffUsers[0].role).toBe('waiter');
		expect(model.staffUsers[0].hasTemporaryPassword).toBe(true);

		model = update(model, {
			type: 'StaffRoleUpdated',
			userId: 'user-waiter-1',
			newRole: 'manager',
			timestamp: 1771000050000,
		});

		expect(model.staffUsers[0].role).toBe('manager');
	});
});
