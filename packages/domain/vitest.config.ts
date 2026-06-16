import { defineConfig } from 'vitest/config';

// The domain core is pure logic — a Node environment (no DOM, no browser)
// matches how it actually runs inside Convex's V8 isolate and on native clients.
export default defineConfig({
	test: {
		environment: 'node',
		include: ['src/**/*.test.ts'],
	},
});
