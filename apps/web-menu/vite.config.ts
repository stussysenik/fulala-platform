import { sveltekit } from '@sveltejs/kit/vite';
import UnoCSS from 'unocss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// UnoCSS must precede sveltekit so its transform runs first.
	plugins: [UnoCSS(), sveltekit()],
	server: {
		fs: {
			allow: ['convex']
		}
	}
});
