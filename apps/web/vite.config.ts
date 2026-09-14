import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import UnoCSS from 'unocss/vite';
import { defineConfig } from 'vite';
import { localBackendPlugin } from './vite-local-backend';

export default defineConfig({
	// localBackendPlugin (if VITE_BACKEND=local) must precede sveltekit so its
	// convex/browser alias resolves first.
	plugins: [UnoCSS(), localBackendPlugin(), tailwindcss(), sveltekit()],
	server: {
		port: 5173,
		allowedHosts: ['.trycloudflare.com']
	}
});
