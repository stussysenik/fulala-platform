import { defineConfig } from 'vitest/config';

// Pure migration/mapping logic is tested here in a Node env, with no live Convex
// deployment required. Convex-function integration tests (convex-test) live
// separately and are gated on a local deployment.
export default defineConfig({
	test: {
		environment: 'node',
		include: ['src/**/*.test.ts'],
	},
});
