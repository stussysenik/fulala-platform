/**
 * TEA (The Elm Architecture) & Event-Sourcing Domain Engine
 *
 * Implements deterministic Model-Update-View state machine for the Fulala Platform.
 * All mutations in the system can be expressed as typed TEA messages or folded from
 * an append-only event stream (orderLedger, adminSessions, menuArchive, canvasDocs).
 */

import type { OrderType, Fulfilment } from './orderType';
import type { Tender } from './orderPayments';

export interface OrderItemState {
	menuItemId: string;
	name: string;
	quantity: number;
	unitPrice: number;
	selectedModifiers?: Record<string, unknown>;
	note?: string;
}

export interface OrderState {
	id: string;
	sessionId: string;
	orderType: OrderType;
	fulfilment: Fulfilment;
	status: 'active' | 'submitted' | 'completed' | 'cancelled';
	kdsStatus?: 'preparing' | 'ready' | 'served';
	items: OrderItemState[];
	subtotal: number;
	tax: number;
	total: number;
	tableNumber?: string;
	tableId?: string;
	dueAt: number;
	dailyNumber?: number;
	dayKey?: string;
	paymentStatus: 'unpaid' | 'paid' | 'refunded';
	payments: {
		tender: Tender;
		amount: number;
		reference: string;
		actor: string;
		at: number;
	}[];
	createdAt: number;
	updatedAt: number;
}

export interface MenuItemState {
	id: string;
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	price: number;
	categoryId: string;
	isAvailable: boolean;
	signatureEmoji?: string;
}

export interface StaffUserState {
	id: string;
	email: string;
	name: string;
	role: 'owner' | 'manager' | 'waiter' | 'kitchen';
	isActive: boolean;
	hasTemporaryPassword?: boolean;
	lastLoginAt?: number;
	createdAt: number;
}

export interface GalleryItemState {
	id: string;
	mediaId: string;
	category: string;
	title?: string;
	description?: string;
	isFeatured: boolean;
	createdAt: number;
}

export interface CanvasDesignState {
	id: string;
	name: string;
	screenSlug?: string;
	isLive: boolean;
	version: number;
	updatedAt: number;
}

export interface DailySnapshotState {
	date: string;
	createdAt: number;
	menuItemsCount: number;
}

export interface TeaModel {
	orders: OrderState[];
	menuItems: MenuItemState[];
	staffUsers: StaffUserState[];
	galleryItems: GalleryItemState[];
	canvasDesigns: CanvasDesignState[];
	dailySnapshots: DailySnapshotState[];
	version: number;
}

export type TeaMsg =
	| {
			type: 'OrderCreated';
			orderId: string;
			sessionId: string;
			orderType: OrderType;
			fulfilment: Fulfilment;
			tableNumber?: string;
			tableId?: string;
			dueAt: number;
			timestamp: number;
	  }
	| {
			type: 'ItemAdded';
			orderId: string;
			menuItemId: string;
			name: string;
			quantity: number;
			unitPrice: number;
			selectedModifiers?: Record<string, unknown>;
			note?: string;
			timestamp: number;
	  }
	| {
			type: 'OrderSubmitted';
			orderId: string;
			dailyNumber: number;
			dayKey: string;
			timestamp: number;
	  }
	| {
			type: 'KdsAdvanced';
			orderId: string;
			fromStatus?: string;
			toStatus: 'preparing' | 'ready' | 'served';
			timestamp: number;
	  }
	| {
			type: 'OrderPaid';
			orderId: string;
			tender: Tender;
			amount: number;
			reference: string;
			actor: string;
			timestamp: number;
	  }
	| {
			type: 'OrderRefunded';
			orderId: string;
			tender: Tender;
			amount: number;
			reference: string;
			actor: string;
			timestamp: number;
	  }
	| {
			type: 'OrderCancelled';
			orderId: string;
			reason?: string;
			timestamp: number;
	  }
	| {
			type: 'OrderCompleted';
			orderId: string;
			timestamp: number;
	  }
	| {
			type: 'MenuItemAdded';
			id: string;
			name: string;
			nameLocal?: string;
			nameChinese?: string;
			price: number;
			categoryId: string;
			isAvailable: boolean;
			timestamp: number;
	  }
	| {
			type: 'MenuItemAvailabilityToggled';
			id: string;
			isAvailable: boolean;
			timestamp: number;
	  }
	| {
			type: 'StaffCreated';
			userId: string;
			email: string;
			name: string;
			role: 'owner' | 'manager' | 'waiter' | 'kitchen';
			tempPasswordIssued?: string;
			timestamp: number;
	  }
	| {
			type: 'StaffRoleUpdated';
			userId: string;
			newRole: 'owner' | 'manager' | 'waiter' | 'kitchen';
			timestamp: number;
	  }
	| {
			type: 'GalleryItemAdded';
			id: string;
			mediaId: string;
			category: string;
			title?: string;
			description?: string;
			isFeatured: boolean;
			timestamp: number;
	  }
	| {
			type: 'CanvasPublished';
			id: string;
			name: string;
			screenSlug: string;
			version: number;
			timestamp: number;
	  }
	| {
			type: 'SnapshotRecorded';
			date: string;
			menuItemsCount: number;
			timestamp: number;
	  };

export type TeaEvent = TeaMsg;

export function initModel(): TeaModel {
	return {
		orders: [],
		menuItems: [],
		staffUsers: [],
		galleryItems: [],
		canvasDesigns: [],
		dailySnapshots: [],
		version: 0,
	};
}

export function update(model: TeaModel, msg: TeaMsg): TeaModel {
	const nextVersion = model.version + 1;

	switch (msg.type) {
		case 'OrderCreated': {
			const newOrder: OrderState = {
				id: msg.orderId,
				sessionId: msg.sessionId,
				orderType: msg.orderType,
				fulfilment: msg.fulfilment,
				status: 'active',
				items: [],
				subtotal: 0,
				tax: 0,
				total: 0,
				tableNumber: msg.tableNumber,
				tableId: msg.tableId,
				dueAt: msg.dueAt,
				paymentStatus: 'unpaid',
				payments: [],
				createdAt: msg.timestamp,
				updatedAt: msg.timestamp,
			};
			return {
				...model,
				orders: [newOrder, ...model.orders.filter((o) => o.id !== msg.orderId)],
				version: nextVersion,
			};
		}

		case 'ItemAdded': {
			return {
				...model,
				orders: model.orders.map((o) => {
					if (o.id !== msg.orderId) return o;
					const items = [
						...o.items,
						{
							menuItemId: msg.menuItemId,
							name: msg.name,
							quantity: msg.quantity,
							unitPrice: msg.unitPrice,
							selectedModifiers: msg.selectedModifiers,
							note: msg.note,
						},
					];
					const subtotal = items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
					return {
						...o,
						items,
						subtotal,
						tax: Math.round(subtotal * 0.12),
						total: subtotal,
						updatedAt: msg.timestamp,
					};
				}),
				version: nextVersion,
			};
		}

		case 'OrderSubmitted': {
			return {
				...model,
				orders: model.orders.map((o) => {
					if (o.id !== msg.orderId) return o;
					return {
						...o,
						status: 'submitted',
						dailyNumber: msg.dailyNumber,
						dayKey: msg.dayKey,
						updatedAt: msg.timestamp,
					};
				}),
				version: nextVersion,
			};
		}

		case 'KdsAdvanced': {
			return {
				...model,
				orders: model.orders.map((o) => {
					if (o.id !== msg.orderId) return o;
					return {
						...o,
						kdsStatus: msg.toStatus,
						updatedAt: msg.timestamp,
					};
				}),
				version: nextVersion,
			};
		}

		case 'OrderPaid': {
			return {
				...model,
				orders: model.orders.map((o) => {
					if (o.id !== msg.orderId) return o;
					const payments = [
						...o.payments,
						{
							tender: msg.tender,
							amount: msg.amount,
							reference: msg.reference,
							actor: msg.actor,
							at: msg.timestamp,
						},
					];
					return {
						...o,
						paymentStatus: 'paid',
						payments,
						updatedAt: msg.timestamp,
					};
				}),
				version: nextVersion,
			};
		}

		case 'OrderRefunded': {
			return {
				...model,
				orders: model.orders.map((o) => {
					if (o.id !== msg.orderId) return o;
					const payments = [
						...o.payments,
						{
							tender: msg.tender,
							amount: -Math.abs(msg.amount),
							reference: msg.reference,
							actor: msg.actor,
							at: msg.timestamp,
						},
					];
					const net = payments.reduce((acc, p) => acc + p.amount, 0);
					return {
						...o,
						paymentStatus: net <= 0 ? 'refunded' : 'paid',
						payments,
						updatedAt: msg.timestamp,
					};
				}),
				version: nextVersion,
			};
		}

		case 'OrderCancelled': {
			return {
				...model,
				orders: model.orders.map((o) => {
					if (o.id !== msg.orderId) return o;
					return {
						...o,
						status: 'cancelled',
						updatedAt: msg.timestamp,
					};
				}),
				version: nextVersion,
			};
		}

		case 'OrderCompleted': {
			return {
				...model,
				orders: model.orders.map((o) => {
					if (o.id !== msg.orderId) return o;
					return {
						...o,
						status: 'completed',
						kdsStatus: 'served',
						updatedAt: msg.timestamp,
					};
				}),
				version: nextVersion,
			};
		}

		case 'StaffCreated': {
			const user: StaffUserState = {
				id: msg.userId,
				email: msg.email,
				name: msg.name,
				role: msg.role,
				isActive: true,
				hasTemporaryPassword: Boolean(msg.tempPasswordIssued),
				createdAt: msg.timestamp,
			};
			return {
				...model,
				staffUsers: [...model.staffUsers.filter((u) => u.id !== msg.userId), user],
				version: nextVersion,
			};
		}

		case 'StaffRoleUpdated': {
			return {
				...model,
				staffUsers: model.staffUsers.map((u) =>
					u.id === msg.userId ? { ...u, role: msg.newRole } : u
				),
				version: nextVersion,
			};
		}

		case 'GalleryItemAdded': {
			const item: GalleryItemState = {
				id: msg.id,
				mediaId: msg.mediaId,
				category: msg.category,
				title: msg.title,
				description: msg.description,
				isFeatured: msg.isFeatured,
				createdAt: msg.timestamp,
			};
			return {
				...model,
				galleryItems: [...model.galleryItems.filter((g) => g.id !== msg.id), item],
				version: nextVersion,
			};
		}

		case 'CanvasPublished': {
			const design: CanvasDesignState = {
				id: msg.id,
				name: msg.name,
				screenSlug: msg.screenSlug,
				isLive: true,
				version: msg.version,
				updatedAt: msg.timestamp,
			};
			return {
				...model,
				canvasDesigns: [...model.canvasDesigns.filter((d) => d.id !== msg.id), design],
				version: nextVersion,
			};
		}

		case 'SnapshotRecorded': {
			const snap: DailySnapshotState = {
				date: msg.date,
				createdAt: msg.timestamp,
				menuItemsCount: msg.menuItemsCount,
			};
			return {
				...model,
				dailySnapshots: [...model.dailySnapshots.filter((s) => s.date !== msg.date), snap],
				version: nextVersion,
			};
		}

		default:
			return model;
	}
}

export function foldEvents(initialModel: TeaModel, events: readonly TeaEvent[]): TeaModel {
	return events.reduce((acc, evt) => update(acc, evt), initialModel);
}
