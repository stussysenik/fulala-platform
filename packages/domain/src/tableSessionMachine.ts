/**
 * Table-session lifecycle (design D2): a QR scan opens a table-scoped session,
 * the session hosts the table's orders, and it closes when the guests leave or
 * staff settle the table.
 *
 *   idle → active → closed
 *
 * Idempotent scan (fixes F5 "scan over-counts"): scanning an already-open table
 * does NOT open a second session or bump the counter — `SCAN` while `active` is
 * a no-op. Only the first scan transitions `idle → active`. The backend's
 * `openSessionFromScan` mirrors this: same scan, same session.
 */

import { assign, setup } from 'xstate';

export type TableSessionStatus = 'idle' | 'active' | 'closed';

export interface TableSessionContext {
	/** Human table code from the QR payload, e.g. 'T-01'. */
	tableCode: string | null;
	/** Number of distinct scans that actually opened a session (always 0 or 1). */
	openedByScan: boolean;
	/** Optimistic-concurrency token for session writes. */
	sessionVersion: number;
}

export type TableSessionEvent =
	| { type: 'SCAN'; tableCode: string }
	| { type: 'CLOSE' };

export const tableSessionMachine = setup({
	types: {
		context: {} as TableSessionContext,
		events: {} as TableSessionEvent,
	},
	actions: {
		bump: assign({ sessionVersion: ({ context }) => context.sessionVersion + 1 }),
		open: assign({
			tableCode: ({ event }) => (event.type === 'SCAN' ? event.tableCode : null),
			openedByScan: true,
		}),
	},
}).createMachine({
	id: 'tableSession',
	initial: 'idle',
	context: {
		tableCode: null,
		openedByScan: false,
		sessionVersion: 0,
	},
	states: {
		idle: {
			on: {
				SCAN: { target: 'active', actions: ['open', 'bump'] },
			},
		},
		active: {
			on: {
				// Idempotent: re-scanning an open table keeps the same session (F5).
				SCAN: {},
				CLOSE: { target: 'closed', actions: 'bump' },
			},
		},
		closed: { type: 'final' },
	},
});
