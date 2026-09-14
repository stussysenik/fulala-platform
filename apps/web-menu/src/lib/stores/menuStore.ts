import { derived, type Readable } from 'svelte/store';
import { useQuery } from '$lib/convex';
import { api } from '../../../../convex/_generated/api';
import { browser } from '$app/environment';
import type { Doc } from '../../../../convex/_generated/dataModel';

// ============================================================================
// Centralized Menu Store
//
// Fetches the full menu once via getFullMenu, exposes it app-wide. Components
// subscribe to derived slices instead of each spawning their own subscription.
// ============================================================================

export interface MenuCategoryWithItems {
	category: Doc<'categories'>;
	items: Doc<'menuItems'>[];
}

let allCategories: Doc<'categories'>[] = [];
let allItems: Doc<'menuItems'>[] = [];
let loaded = false;

const fullMenuQuery = browser ? useQuery(api.menu.getFullMenu, {}) : null;

export const menuStore: Readable<MenuCategoryWithItems[]> = derived(
	fullMenuQuery as Readable<Array<Doc<'categories'> & { items: Doc<'menuItems'>[] }> | undefined>,
	($menu: Array<Doc<'categories'> & { items: Doc<'menuItems'>[] }> | undefined, set: (value: MenuCategoryWithItems[]) => void) => {
		if (!$menu) return;

		allCategories = $menu;
		allItems = $menu.flatMap((c: Doc<'categories'> & { items: Doc<'menuItems'>[] }) => c.items);
		loaded = true;

		const grouped: MenuCategoryWithItems[] = $menu.map((c) => ({
			category: c,
			items: c.items.filter((i: Doc<'menuItems'>) => i.isAvailable),
		}));

		set(grouped);
	},
	[] as MenuCategoryWithItems[],
);

// Lookup helpers (use after store has loaded)
export function getItemByCode(code: string): Doc<'menuItems'> | undefined {
	return allItems.find((i) => i.itemCode === code);
}

export function getCategoryItems(categoryName: string): Doc<'menuItems'>[] {
	const cat = allCategories.find((c) => c.name === categoryName);
	if (!cat) return [];
	return allItems
		.filter((i) => i.categoryId === cat._id && i.isAvailable)
		.sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getAllItems(): Doc<'menuItems'>[] {
	return allItems;
}

export function isMenuLoaded(): boolean {
	return loaded;
}
