import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	ssr: {
		// Bundle @fulala/domain and @fulala/admin instead of externalizing them.
		// When externalized, Node's native ESM resolver handles their extensionless
		// relative imports and fails ('Cannot find module ./board'). Vite's own
		// resolver handles them fine, so we keep them in the bundle.
		noExternal: ['@fulala/domain', '@fulala/admin'],
	},
	server: {
		port: 5175,
		fs: {
			// web-site owns no convex/ — it imports the canonical generated `api`
			// from apps/web-menu. Vite must be allowed to serve that out-of-root dir.
			allow: [path.resolve('../web-menu/convex')],
		},
	},
	build: {
		// Don't fail on warnings
		rollupOptions: {
			onwarn(warning, warn) {
				// Suppress a11y warnings
				if (warning.code === 'PLUGIN_WARNING' &&
					warning.message?.includes('a11y')) {
					return;
				}
				warn(warning);
			}
		}
	}
});
