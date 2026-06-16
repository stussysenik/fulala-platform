/**
 * Legacy site-app (`fulala.cz`, Convex `jovial-perch-285`) → canonical.
 *
 * The site `menuItems` are simpler (title/price/category-string/priceDisplay)
 * and its `orders` already use a richer 7-state lifecycle close to canonical —
 * the one real correction is VAT: the site charged 21%, the canonical food rate
 * is 12% (design F3). Historical order money is preserved (unit-converted, not
 * re-taxed); the rate snapshot reflects what the order actually charged.
 */

import { fromCzk } from '@fulala/domain';
import type {
	CanonicalMenuItemInput,
	CanonicalOrderInput,
	CanonicalOrderItemInput,
	OrderStatusCanonical,
} from './canonical.js';

export interface LegacySiteMenuItem {
	title: string;
	description: string;
	price: number; // whole CZK
	category: string;
	isAvailable: boolean;
	sortOrder: number;
}

export function toCanonicalMenuItem(
	legacy: LegacySiteMenuItem,
	categoryId: string
): CanonicalMenuItemInput {
	return {
		name: legacy.title,
		description: legacy.description,
		price: fromCzk(legacy.price),
		categoryId,
		isAvailable: legacy.isAvailable,
		sortOrder: legacy.sortOrder,
	};
}

/** Site order status → canonical. Only `pending` needs remapping → `submitted`. */
export function mapOrderStatus(
	status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'completed' | 'cancelled'
): OrderStatusCanonical {
	return status === 'pending' ? 'submitted' : status;
}

export interface LegacySiteOrder {
	orderNumber: string;
	status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'completed' | 'cancelled';
	items: {
		menuItemId: string;
		title: string;
		price: number; // CZK
		quantity: number;
		notes?: string;
	}[];
	subtotal: number; // CZK
	tax: number; // CZK
	total: number; // CZK
	customerName?: string;
	customerPhone?: string;
	notes?: string;
	createdAt: number;
	updatedAt: number;
	completedAt?: number;
}

export function toCanonicalOrder(
	legacy: LegacySiteOrder,
	opts: {
		dayKey: string;
		dailySeq: number;
		/** The rate this historical order actually charged (site = 0.21). */
		chargedVatRate: number;
		resolveMenuItemId: (legacyId: string) => string;
	}
): { order: CanonicalOrderInput; items: Omit<CanonicalOrderItemInput, 'orderId'>[] } {
	const status = mapOrderStatus(legacy.status);
	const order: CanonicalOrderInput = {
		orderNumber: legacy.orderNumber,
		dayKey: opts.dayKey,
		dailySeq: opts.dailySeq,
		status,
		source: 'qr',
		fulfillment: 'dine-in',
		subtotal: fromCzk(legacy.subtotal),
		tax: fromCzk(legacy.tax),
		total: fromCzk(legacy.total),
		vatRate: opts.chargedVatRate,
		settled: status === 'completed',
		stateVersion: 0,
		...(legacy.customerName !== undefined ? { customerName: legacy.customerName } : {}),
		...(legacy.customerPhone !== undefined ? { customerPhone: legacy.customerPhone } : {}),
		...(legacy.notes !== undefined ? { notes: legacy.notes } : {}),
		createdAt: legacy.createdAt,
		updatedAt: legacy.updatedAt,
	};

	const items = legacy.items.map((line) => ({
		menuItemId: opts.resolveMenuItemId(line.menuItemId),
		nameSnapshot: line.title,
		unitPrice: fromCzk(line.price),
		quantity: line.quantity,
		effectiveVatRate: opts.chargedVatRate,
		lineSubtotal: fromCzk(line.price * line.quantity),
		...(line.notes !== undefined ? { notes: line.notes } : {}),
	}));

	return { order, items };
}
