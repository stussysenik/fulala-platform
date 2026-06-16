import { createActor } from 'xstate';
import { describe, expect, it } from 'vitest';
import { tableSessionMachine } from './tableSessionMachine.js';

const start = () => {
	const actor = createActor(tableSessionMachine);
	actor.start();
	return actor;
};

describe('table-session machine', () => {
	it('opens a session on first scan', () => {
		const a = start();
		a.send({ type: 'SCAN', tableCode: 'T-01' });
		const snap = a.getSnapshot();
		expect(snap.value).toBe('active');
		expect(snap.context.tableCode).toBe('T-01');
		expect(snap.context.sessionVersion).toBe(1);
	});

	it('is idempotent: re-scanning an open table does not open a second session (F5)', () => {
		const a = start();
		a.send({ type: 'SCAN', tableCode: 'T-01' });
		a.send({ type: 'SCAN', tableCode: 'T-01' });
		a.send({ type: 'SCAN', tableCode: 'T-01' });
		const snap = a.getSnapshot();
		expect(snap.value).toBe('active');
		expect(snap.context.sessionVersion).toBe(1); // no extra bumps
	});

	it('closes an active session', () => {
		const a = start();
		a.send({ type: 'SCAN', tableCode: 'T-01' });
		a.send({ type: 'CLOSE' });
		const snap = a.getSnapshot();
		expect(snap.value).toBe('closed');
		expect(snap.status).toBe('done');
		expect(snap.context.sessionVersion).toBe(2);
	});

	it('ignores CLOSE before any scan', () => {
		const a = start();
		a.send({ type: 'CLOSE' });
		expect(a.getSnapshot().value).toBe('idle');
	});
});
