import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

/**
 * Host-based domain routing (design D-D).
 *
 * Two domains, one build:
 *   - menu.fulala.cz  → (guest) surface (default)
 *   - fulala.cz       → (public) surface (default)
 *
 * /admin is reachable on BOTH domains — the surface only selects which
 * route group is the *default* index, not which routes exist.
 *
 * SvelteKit route groups don't create URL namespaces, so only (guest) owns
 * `/`. The public domain's `/` is redirected to `/story` (the public index).
 *
 * Reads the Host header (works behind Vercel's proxy). Falls back to
 * PUBLIC_MENU_DOMAIN env override for local dev.
 */
export const load: LayoutServerLoad = ({ request, url }) => {
	const menuDomain = process.env.PUBLIC_MENU_DOMAIN ?? 'menu.fulala.cz';

	// In dev, Host header is "localhost:port" — use ?surface= to override.
	let surface: 'guest' | 'public' = 'guest';
	if (import.meta.env.DEV) {
		const override = url.searchParams.get('surface');
		if (override === 'guest' || override === 'public') {
			surface = override;
		}
	} else {
		const host = request.headers.get('host') ?? '';
		const isMenu = host === menuDomain || host.startsWith('menu.');
		surface = isMenu ? 'guest' : 'public';
	}

	// Public domain redirects `/` → `/story` (its index). Guest keeps `/`.
	if (surface === 'public' && url.pathname === '/') {
		throw redirect(302, '/story');
	}

	return { surface };
};
