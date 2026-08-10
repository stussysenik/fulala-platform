import { defineConfig } from 'vitest/config';

// Unit tests only — pure TS domain modules. Playwright owns tests/*.spec.ts.
export default defineConfig({
	test: {
		// Domain tests live in src/; the failure-atomic binding-mutation test in
		// convex/ drives the real handler with a recording fake db; the cross-device
		// checkout harness in e2e/ drives the public order graph end-to-end. All run here.
		include: ['src/**/*.test.ts', 'convex/**/*.test.ts', 'e2e/**/*.test.ts'],
		coverage: {
			provider: 'v8',
			// Gate the well-tested domain logic only; UI/routes are covered by
			// Playwright, not vitest, so including them would make thresholds noise.
			include: ['src/lib/domain/**/*.ts'],
			exclude: ['src/lib/domain/**/*.test.ts'],
			reporter: ['text', 'html'],
			// Floors below current actuals (lines/stmts ~95%, funcs ~94%,
			// branches ~91%) — meaningful regression guard with headroom.
			thresholds: {
				lines: 85,
				functions: 85,
				statements: 85,
				branches: 80,
			},
		},
	},
});
