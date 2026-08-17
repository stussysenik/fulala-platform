import type { Lang } from '../i18n/store';

/**
 * Capacity — the last gate an order passes before it is written.
 *
 * Capacity is whatever makes a restaurant say "not that, not now": an 86'd
 * item, a full pickup slot, an empty freezer, an address out of range. Only the
 * first of those is real today; the others arrive with the change that opens
 * their order type (`open-preorder-pickup`, `open-retail-freezer`,
 * `open-delivery`) and land in `convex/lib/capacity.ts` beside this fold.
 *
 * Pure TS, zero Convex imports — the shell reads the menu rows, this decides.
 */

/** What the fold needs to know about a menu item: is it on, and what is it called. */
export type CatalogueEntry = {
	menuItemId: string;
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	isAvailable: boolean;
};

export type CapacityLine = { menuItemId: string };

export type CapacityError = {
	code: 'item_unavailable';
	items: Omit<CatalogueEntry, 'isAvailable'>[];
};

export type CapacityResult = { ok: true } | { ok: false; error: CapacityError };

/**
 * Refuse an order that carries an item the kitchen has switched off, naming
 * every offending item once so the guest surface can point at the line rather
 * than shrug. A line whose item is missing from the catalogue is not our
 * refusal to make — pricing throws on it first.
 */
export function checkAvailability(
	lines: readonly CapacityLine[],
	catalogue: ReadonlyMap<string, CatalogueEntry>
): CapacityResult {
	const refused: CapacityError['items'] = [];
	const seen = new Set<string>();

	for (const line of lines) {
		if (seen.has(line.menuItemId)) continue;
		const entry = catalogue.get(line.menuItemId);
		if (!entry || entry.isAvailable) continue;
		seen.add(line.menuItemId);
		refused.push({
			menuItemId: entry.menuItemId,
			name: entry.name,
			nameLocal: entry.nameLocal,
			nameChinese: entry.nameChinese,
		});
	}

	return refused.length === 0
		? { ok: true }
		: { ok: false, error: { code: 'item_unavailable', items: refused } };
}

/**
 * Recognise a capacity refusal in whatever a mutation threw. A `ConvexError`
 * arrives at the client with its payload on `.data`; anything else — a dropped
 * connection, a pricing error, a bug — returns `null` and keeps the generic
 * message, because guessing at an unknown failure is worse than saying nothing.
 */
export function capacityErrorFrom(thrown: unknown): CapacityError | null {
	if (!thrown || typeof thrown !== 'object' || !('data' in thrown)) return null;
	const data = (thrown as { data: unknown }).data;
	if (!data || typeof data !== 'object') return null;
	const { code, items } = data as { code?: unknown; items?: unknown };
	if (code !== 'item_unavailable' || !Array.isArray(items)) return null;
	return { code, items: items as CapacityError['items'] };
}

/**
 * Name a refused item the way the guest reads the menu: their own language
 * first, then the Chinese name the item carries, because that is the name half
 * this room orders by.
 */

export function itemLabel(
	item: Omit<CatalogueEntry, 'isAvailable'>,
	lang: Lang
): string {
	const primary = (lang === 'cs' ? item.nameLocal : item.name) || item.name;
	return item.nameChinese ? `${primary} (${item.nameChinese})` : primary;
}
