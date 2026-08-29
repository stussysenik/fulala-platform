import { sveltekit } from '@sveltejs/kit/vite';
import UnoCSS from 'unocss/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// UnoCSS + tailwind both precede sveltekit so their transforms run first.
	plugins: [UnoCSS(), tailwindcss(), sveltekit()],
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
