import adapter from '@sveltejs/adapter-vercel';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({
			runtime: 'nodejs20.x',
			regions: ['fra1']
		}),
		alias: {
			// Both apps resolve the canonical generated `api` through this alias.
			// web-menu points at its own convex/; web-site points at web-menu's.
			$convex: 'convex'
		}
	}
};

export default config;
