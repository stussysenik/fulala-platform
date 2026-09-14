/**
 * Menu-data port — how the *deliverable* (renderer/exporter) reads live menu
 * content without knowing it comes from Convex.
 *
 * This is the "separate the artist from the deliverable" seam: the renderer
 * resolves a {@link CanvasDoc} against a `MenuDataSource` to produce pixels. In
 * the app that source is backed by Convex queries; in tests/Storybook it is a
 * fixed {@link StaticMenuDataSource}. The renderer is identical either way, so
 * the same component path serves the editor preview, the TV, and the PNG/PDF
 * export — one deliverable, many surfaces.
 */

export interface MenuItemView {
	id: string;
	categoryName: string;
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	/** Display price string already formatted in the active currency. */
	price: string;
	imageUrl?: string;
	allergenCodes?: string[];
	available: boolean;
	sortOrder: number;
}

export interface CategoryView {
	name: string;
	displayName: string;
	displayNameLocal?: string;
	subtitle?: string;
}

export interface MenuDataSource {
	categories(): CategoryView[];
	itemsInCategory(categoryName: string): MenuItemView[];
	item(id: string): MenuItemView | undefined;
}

/** Fixed data source for tests, Storybook, and offline preview. */
export class StaticMenuDataSource implements MenuDataSource {
	private byId: Map<string, MenuItemView>;

	constructor(
		private cats: CategoryView[],
		private items: MenuItemView[],
	) {
		this.byId = new Map(items.map((i) => [i.id, i]));
	}

	categories(): CategoryView[] {
		return this.cats;
	}

	itemsInCategory(categoryName: string): MenuItemView[] {
		return this.items
			.filter((i) => i.categoryName === categoryName)
			.sort((a, b) => a.sortOrder - b.sortOrder);
	}

	item(id: string): MenuItemView | undefined {
		return this.byId.get(id);
	}
}
