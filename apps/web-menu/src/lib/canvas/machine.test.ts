import { describe, expect, it } from 'vitest';
import { INITIAL_PHASE, canTransition, isLocked, nextPhase, transition } from './machine';

describe('editor phase machine', () => {
	it('starts in creating', () => {
		expect(INITIAL_PHASE).toBe('creating');
	});

	it('walks the happy path creating → editing → previewing → exporting → editing', () => {
		let p = INITIAL_PHASE;
		p = transition(p, { type: 'created' });
		expect(p).toBe('editing');
		p = transition(p, { type: 'preview' });
		expect(p).toBe('previewing');
		p = transition(p, { type: 'export' });
		expect(p).toBe('exporting');
		p = transition(p, { type: 'exportDone' });
		expect(p).toBe('editing');
	});

	it('ignores illegal events (stays put)', () => {
		expect(transition('creating', { type: 'export' })).toBe('creating');
		expect(canTransition('creating', { type: 'export' })).toBe(false);
		expect(nextPhase('editing', { type: 'exportDone' })).toBeNull();
	});

	it('locks content while previewing or exporting', () => {
		expect(isLocked('editing')).toBe(false);
		expect(isLocked('previewing')).toBe(true);
		expect(isLocked('exporting')).toBe(true);
	});
});
