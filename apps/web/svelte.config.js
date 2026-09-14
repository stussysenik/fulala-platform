import adapter from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	vitePlugin: {
		inspector: true
	},
	kit: {
		adapter: adapter({
			runtime: 'nodejs20.x',
			regions: ['fra1']
		}),
		alias: {
			// Unified app repoints at the canonical backend (apps/web-menu's Convex
			// deployment) and owns no backend of its own — it consumes the canonical
			// generated `api` directly. NEVER run `convex dev`/`deploy` from apps/web;
			// web-menu is the single source of truth (design D1/D8).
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
