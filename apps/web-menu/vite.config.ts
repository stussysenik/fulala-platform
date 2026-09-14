import { sveltekit } from '@sveltejs/kit/vite';
import UnoCSS from 'unocss/vite';
import { defineConfig } from 'vite';
import { localBackendPlugin } from './vite-local-backend.ts';

export default defineConfig({
	// UnoCSS must precede sveltekit so its transform runs first.
	plugins: [UnoCSS(), localBackendPlugin(), sveltekit()],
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
