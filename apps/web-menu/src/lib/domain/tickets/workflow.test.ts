import { describe, it, expect } from 'vitest';
import {
	STATUS,
	assertTransition,
	legalTransitions,
	isTerminal,
	type TicketStatus,
} from './workflow';

describe('ticket workflow — legal transitions', () => {
	it('accepts the main line open → in_progress → done', () => {
		expect(assertTransition(STATUS.open, STATUS.in_progress)).toBe(STATUS.in_progress);
		expect(assertTransition(STATUS.in_progress, STATUS.done)).toBe(STATUS.done);
	});

	it('allows blocked to branch off in_progress and unblock back', () => {
		expect(assertTransition(STATUS.in_progress, STATUS.blocked)).toBe(STATUS.blocked);
		expect(assertTransition(STATUS.blocked, STATUS.in_progress)).toBe(STATUS.in_progress);
	});

	it('reopens a done ticket to open', () => {
		expect(assertTransition(STATUS.done, STATUS.open)).toBe(STATUS.open);
	});

	it('allows cancel from any non-cancelled status', () => {
		expect(assertTransition(STATUS.open, STATUS.cancelled)).toBe(STATUS.cancelled);
		expect(assertTransition(STATUS.in_progress, STATUS.cancelled)).toBe(STATUS.cancelled);
		expect(assertTransition(STATUS.blocked, STATUS.cancelled)).toBe(STATUS.cancelled);
		expect(assertTransition(STATUS.done, STATUS.cancelled)).toBe(STATUS.cancelled);
	});

	it('reopens a cancelled ticket to open', () => {
		expect(assertTransition(STATUS.cancelled, STATUS.open)).toBe(STATUS.open);
	});

	it('a same-status call is a no-op (returns status, no throw)', () => {
		expect(assertTransition(STATUS.open, STATUS.open)).toBe(STATUS.open);
	});
});

describe('ticket workflow — illegal transitions throw', () => {
	it('rejects done → in_progress (must reopen through open)', () => {
		expect(() => assertTransition(STATUS.done, STATUS.in_progress)).toThrow(/Illegal ticket transition/);
	});

	it('rejects open → done (must go through in_progress)', () => {
		expect(() => assertTransition(STATUS.open, STATUS.done)).toThrow(/Illegal ticket transition/);
	});

	it('rejects cancelled → in_progress (must reopen through open)', () => {
		expect(() => assertTransition(STATUS.cancelled, STATUS.in_progress)).toThrow(/Illegal ticket transition/);
	});

	it('rejects blocked → done (must go through in_progress)', () => {
		expect(() => assertTransition(STATUS.blocked, STATUS.done)).toThrow(/Illegal ticket transition/);
	});
});

describe('legalTransitions — exhaustive per status', () => {
	const cases: [TicketStatus, TicketStatus[]][] = [
		[STATUS.open, [STATUS.in_progress, STATUS.blocked, STATUS.cancelled]],
		[STATUS.in_progress, [STATUS.open, STATUS.blocked, STATUS.done, STATUS.cancelled]],
		[STATUS.blocked, [STATUS.in_progress, STATUS.open, STATUS.cancelled]],
		[STATUS.done, [STATUS.open, STATUS.cancelled]],
		[STATUS.cancelled, [STATUS.open]],
	];
	for (const [from, expected] of cases) {
		it(`${from}: ${expected.join(', ')}`, () => {
			expect(legalTransitions(from).toSorted()).toEqual([...expected].toSorted());
		});
	}
});

describe('isTerminal', () => {
	it('only cancelled is terminal', () => {
		expect(isTerminal(STATUS.cancelled)).toBe(true);
		expect(isTerminal(STATUS.done)).toBe(false);
		expect(isTerminal(STATUS.open)).toBe(false);
		expect(isTerminal(STATUS.in_progress)).toBe(false);
		expect(isTerminal(STATUS.blocked)).toBe(false);
	});
});
