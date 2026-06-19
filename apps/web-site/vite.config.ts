/// <reference types="vitest/config" />
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	server: {
		port: 5175,
		fs: {
			allow: [path.resolve('convex')],
		},
	},
	// Vitest runs unit tests only. Playwright e2e specs (tests/e2e/**) are run
	// via `pnpm test:e2e`, not vitest — including them here crashes vitest.
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		exclude: ['tests/e2e/**', 'node_modules/**'],
		passWithNoTests: true,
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
