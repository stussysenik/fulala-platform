import { categories, menuItems } from '$lib/data/menu';

// SSG: the public menu is finite, identical for every visitor, and changes
// only when staff update it. Prerender once at build time — no client-side
// waterfall, no loading spinners, instant first paint.
export const prerender = true;

export function load() {
  return {
    categories: categories.map((cat) => ({
      ...cat,
      items: menuItems
        .filter((item) => item.categoryId === cat._id)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    })),
    totalItems: menuItems.length,
  };
}
