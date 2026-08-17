import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		port: 5175,
		strictPort: true,
		host: true, // LAN-reachable: phone scans QR → loads this dev server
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
