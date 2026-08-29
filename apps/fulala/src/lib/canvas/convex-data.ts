/**
 * Convex → data-port adapter. The ONLY file that knows the shape of the menu
 * query, so the renderer stays backend-agnostic. Feed it `api.menu.getFullMenu`
 * (categories-with-items, image URLs already resolved server-side) and it
 * returns a MenuDataSource the components draw — real dishes, real photos, no
 * change anywhere downstream. This is the whole "Convex is just updating" idea
 * in one mapper.
 */
import { StaticMenuDataSource, type CategoryView, type MenuDataSource, type MenuItemView } from './data';

/** Loose shapes — only the fields the canvas reads, so this survives schema drift. */
interface FullMenuItem {
	_id: string;
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	price: number;
	priceTiers?: Array<{ quantity?: string; price: number }>;
	imageUrl?: string;
	allergenCodes?: string[];
	isAvailable: boolean;
	sortOrder: number;
}
interface FullMenuCategory {
	name: string;
	displayName: string;
	displayNameLocal?: string;
	subtitle?: string;
	items: FullMenuItem[];
}

/** Whole-CZK → "189 Kč"; multi-tier → "89–199 Kč". */
function formatPrice(item: FullMenuItem): string {
	if (item.priceTiers && item.priceTiers.length > 0) {
		const prices = item.priceTiers.map((t) => t.price);
		const lo = Math.min(...prices);
		const hi = Math.max(...prices);
		return lo === hi ? `${lo} Kč` : `${lo}–${hi} Kč`;
	}
	return `${item.price} Kč`;
}

export function menuDataFromFullMenu(fullMenu: FullMenuCategory[]): MenuDataSource {
	const categories: CategoryView[] = fullMenu.map((c) => ({
		name: c.name,
		displayName: c.displayName,
		displayNameLocal: c.displayNameLocal,
		subtitle: c.subtitle,
	}));

	const items: MenuItemView[] = fullMenu.flatMap((c) =>
		c.items.map((i) => ({
			id: i._id,
			categoryName: c.name,
			name: i.name,
			nameLocal: i.nameLocal,
			nameChinese: i.nameChinese,
			price: formatPrice(i),
			imageUrl: i.imageUrl,
			allergenCodes: i.allergenCodes,
			available: i.isAvailable,
			sortOrder: i.sortOrder,
		})),
	);

	return new StaticMenuDataSource(categories, items);
}
