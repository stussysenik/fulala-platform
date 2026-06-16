/**
 * Plain-data shapes of canonical insert payloads, decoupled from Convex's
 * generated types so the mapping functions stay pure and unit-testable. Money
 * fields are integer haléř (Cents at runtime). Foreign keys are plain strings
 * here; the seed substitutes real Convex Ids.
 */

import type { Cents, OptionGroupConfig } from '@fulala/domain';

export type OrderStatusCanonical =
	| 'draft'
	| 'submitted'
	| 'confirmed'
	| 'preparing'
	| 'ready'
	| 'served'
	| 'completed'
	| 'cancelled';

export interface CanonicalMenuItemInput {
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	description?: string;
	price: Cents;
	categoryId: string;
	isAvailable: boolean;
	sortOrder: number;
	itemCode?: string;
	allergenNumbers?: number[];
	dietaryTags?: string[];
	priceTiers?: { quantity: string; price: Cents }[];
	optionGroups?: OptionGroupConfig[];
	vatRate?: number;
}

export interface CanonicalOrderInput {
	orderNumber: string;
	dayKey: string;
	dailySeq: number;
	status: OrderStatusCanonical;
	source: 'qr' | 'online' | 'staff';
	fulfillment: 'dine-in' | 'takeout';
	tableId?: string;
	sessionId?: string;
	subtotal: Cents;
	tax: Cents;
	total: Cents;
	vatRate: number;
	settled: boolean;
	settlement?: 'paid' | 'pay-at-counter';
	stateVersion: number;
	customerName?: string;
	customerPhone?: string;
	notes?: string;
	createdAt: number;
	updatedAt: number;
}

export interface CanonicalOrderItemInput {
	orderId: string;
	menuItemId: string;
	nameSnapshot: string;
	unitPrice: Cents;
	quantity: number;
	selectedOptions?: unknown;
	addOnPrices?: Cents[];
	effectiveVatRate: number;
	lineSubtotal: Cents;
	notes?: string;
}
