import { defineConfig } from 'vitest/config';

// Pure migration/mapping logic is tested here in a Node env, with no live Convex
// deployment required. This also covers pure helpers under `convex/lib/**`
// (e.g. the payment provider router). Convex-function integration tests
// (convex-test) and the concurrency stress driver live separately and are gated
// on a local deployment.
export default defineConfig({
	test: {
		environment: 'node',
		include: ['src/**/*.test.ts', 'convex/lib/**/*.test.ts'],
	},
});
