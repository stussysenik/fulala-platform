import { sveltekit } from '@sveltejs/kit/vite';
import UnoCSS from 'unocss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// UnoCSS must precede sveltekit so its transform runs first.
	plugins: [UnoCSS(), sveltekit()],
	ssr: {
		// Bundle @fulala/domain and @fulala/admin instead of externalizing them.
		// When externalized, Node's native ESM resolver handles their extensionless
		// relative imports and fails ('Cannot find module ./board'). Vite's own
		// resolver handles them fine, so we keep them in the bundle.
		noExternal: ['@fulala/domain', '@fulala/admin'],
	},
	server: {
		fs: {
			allow: ['convex']
		},
		// Allow the ephemeral Cloudflare quick-tunnel host so a real phone can load
		// this dev server over HTTPS (Vite 7 rejects unknown Host headers otherwise).
		// Drives `pnpm dev:tunnel` → scripts/tunnel.mjs.
		allowedHosts: ['.trycloudflare.com']
	}
});
