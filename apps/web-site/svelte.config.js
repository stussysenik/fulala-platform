import adapter from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// Pin the Vercel runtime to match web-menu (same fleet). Without this the
		// adapter auto-detects the local Node and rejects anything outside its
		// 20/22/24 allowlist — a pre-existing gate, independent of app code.
		adapter: adapter({ runtime: 'nodejs20.x' }),
		alias: {
			// web-site is repointed at the canonical backend (apps/web-menu's Convex
			// deployment, fleet-corgi-5) and owns no backend of its own — it consumes
			// the canonical generated `api` directly. NEVER run `convex dev`/`deploy`
			// from web-site; web-menu is the single source of truth (design D1/D8).
			$convex: '../web-menu/convex',
		}
	},
	onwarn: (warning, handler) => {
		// Suppress a11y warnings
		if (warning.code.startsWith('a11y')) return;
		handler(warning);
	}
};

export default config;
