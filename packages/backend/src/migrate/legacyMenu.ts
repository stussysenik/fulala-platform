/**
 * Legacy menu-app (`menu.fulala.cz`, Convex `cheery-setter-27`) → canonical.
 *
 * Pure functions, unit-tested without a database. They convert the menu app's
 * `menuItems` and `customerOrders` shapes into canonical insert payloads:
 *  - money: whole CZK → integer haléř (`Cents`) via `@fulala/domain`
 *  - options: loose `modifiers`/`drinkOptions` → authoritative `optionGroups`
 *  - status: the menu app's 3-state cart → the canonical 8-state lifecycle
 *
 * Foreign keys (categoryId, menuItemId) are resolved by the caller (seed) and
 * passed in, keeping these functions free of any Convex Id generation.
 */

import { fromCzk, legacyToOptionGroups, type OptionGroupConfig } from '@fulala/domain';
import type {
	CanonicalMenuItemInput,
	CanonicalOrderInput,
	CanonicalOrderItemInput,
	OrderStatusCanonical,
} from './canonical.js';

/** The subset of menu-app `menuItems` fields we migrate. */
export interface LegacyMenuItem {
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	description?: string;
	price: number; // whole CZK
	isAvailable: boolean;
	sortOrder: number;
	itemCode?: string;
	allergenNumbers?: number[];
	dietaryTags?: string[];
	priceTiers?: { quantity: string; price: number }[]; // CZK
	optionGroups?: OptionGroupConfig[];
	modifiers?: Record<string, string[] | undefined>;
	drinkOptions?: {
		temperatures?: string[];
		sugarLevels?: string[];
		addOns?: { name: string; price: number }[];
	};
}

export function toCanonicalMenuItem(
	legacy: LegacyMenuItem,
	categoryId: string
): CanonicalMenuItemInput {
	const optionGroups = legacyToOptionGroups({
		...(legacy.optionGroups ? { optionGroups: legacy.optionGroups } : {}),
		...(legacy.modifiers ? { modifiers: legacy.modifiers } : {}),
		...(legacy.drinkOptions ? { drinkOptions: legacy.drinkOptions } : {}),
	});

	return {
		name: legacy.name,
		...(legacy.nameLocal !== undefined ? { nameLocal: legacy.nameLocal } : {}),
		...(legacy.nameChinese !== undefined ? { nameChinese: legacy.nameChinese } : {}),
		...(legacy.description !== undefined ? { description: legacy.description } : {}),
		price: fromCzk(legacy.price),
		categoryId,
		isAvailable: legacy.isAvailable,
		sortOrder: legacy.sortOrder,
		...(legacy.itemCode !== undefined ? { itemCode: legacy.itemCode } : {}),
		...(legacy.allergenNumbers ? { allergenNumbers: legacy.allergenNumbers } : {}),
		...(legacy.dietaryTags ? { dietaryTags: legacy.dietaryTags } : {}),
		...(legacy.priceTiers
			? {
					priceTiers: legacy.priceTiers.map((t) => ({
						quantity: t.quantity,
						price: fromCzk(t.price),
					})),
				}
			: {}),
		...(optionGroups.length > 0 ? { optionGroups } : {}),
	};
}

/** Menu-app cart status → canonical lifecycle status. */
export function mapCustomerOrderStatus(
	status: 'active' | 'submitted' | 'completed'
): OrderStatusCanonical {
	switch (status) {
		case 'active':
			return 'draft';
		case 'submitted':
			return 'submitted';
		case 'completed':
			return 'completed';
	}
}

export interface LegacyCustomerOrder {
	status: 'active' | 'submitted' | 'completed';
	items: {
		menuItemId: string;
		name: string;
		quantity: number;
		unitPrice: number; // whole CZK
		selectedModifiers?: Record<string, unknown>;
	}[];
	subtotal: number; // CZK
	tax: number; // CZK
	total: number; // CZK
	tableNumber?: string;
	notes?: string;
	createdAt: number;
	updatedAt?: number;
}

/**
 * Convert a menu-app `customerOrders` row to a canonical order + its items.
 * Historical money is preserved (unit-converted, not re-taxed): the original
 * subtotal/tax/total carry through so migrated history stays faithful; only the
 * representation changes (CZK → haléř). New orders compute fresh via the domain.
 */
export function toCanonicalOrder(
	legacy: LegacyCustomerOrder,
	opts: {
		dayKey: string;
		dailySeq: number;
		orderNumber: string;
		vatRate: number;
		resolveMenuItemId: (legacyId: string) => string;
	}
): { order: CanonicalOrderInput; items: Omit<CanonicalOrderItemInput, 'orderId'>[] } {
	const order: CanonicalOrderInput = {
		orderNumber: opts.orderNumber,
		dayKey: opts.dayKey,
		dailySeq: opts.dailySeq,
		status: mapCustomerOrderStatus(legacy.status),
		source: 'qr',
		fulfillment: 'dine-in',
		subtotal: fromCzk(legacy.subtotal),
		tax: fromCzk(legacy.tax),
		total: fromCzk(legacy.total),
		vatRate: opts.vatRate,
		settled: legacy.status === 'completed',
		stateVersion: 0,
		...(legacy.notes !== undefined ? { notes: legacy.notes } : {}),
		createdAt: legacy.createdAt,
		updatedAt: legacy.updatedAt ?? legacy.createdAt,
	};

	const items = legacy.items.map((line) => ({
		menuItemId: opts.resolveMenuItemId(line.menuItemId),
		nameSnapshot: line.name,
		unitPrice: fromCzk(line.unitPrice),
		quantity: line.quantity,
		...(line.selectedModifiers ? { selectedOptions: line.selectedModifiers } : {}),
		effectiveVatRate: opts.vatRate,
		lineSubtotal: fromCzk(line.unitPrice * line.quantity),
	}));

	return { order, items };
}
