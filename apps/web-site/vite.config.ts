import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		// web-site's dedicated dev port (matches README). strictPort makes Vite
		// FAIL instead of silently drifting onto another app's port — which is
		// how requests were landing on an unrelated dev server squatting :5176.
		port: 5181,
		strictPort: true,
		// Bind on all interfaces so a local tunnel (cloudflared) can reach the
		// dev server. Dev-only — the production build/adapter ignores this.
		host: true,
		// Vite rejects requests whose Host header it doesn't recognise. Allow
		// ephemeral Cloudflare Quick Tunnel hosts so phones can hit the dev
		// server over the tunnel URL. Scoped to that one domain on purpose.
		allowedHosts: ['.trycloudflare.com'],
		fs: {
			// `convex` = local shadow backend; `../../packages/backend` = the
			// canonical backend the `$canonical` alias imports from. Both must be
			// servable for dev module resolution to reach across the monorepo.
			allow: [path.resolve('convex'), path.resolve('../../packages/backend')],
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
