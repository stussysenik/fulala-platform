import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		// Dedicated dev port (matches README + web-site's iframe embed at
		// PUBLIC_LIVE_MENU_URL=127.0.0.1:5180). strictPort fails loudly instead
		// of silently drifting to 5173 — which is why the /menu iframe couldn't
		// find the live-menu app.
		port: 5180,
		strictPort: true,
		host: true,
		fs: {
			allow: ['convex', '../../packages/backend']
		}
	}
});
