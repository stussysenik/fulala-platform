import { describe, it, expect } from 'vitest';
import {
	generateHighEntropyPassword,
	generateReadablePassphrase,
	validatePasswordStrength,
	formatCredentialAuditRecord,
	type StaffRole,
} from './credentialManager';

describe('Staff Credential & Password Centralization Manager', () => {
	it('generates high-entropy random passwords suitable for staff and superadmins', () => {
		const pwd1 = generateHighEntropyPassword(16);
		const pwd2 = generateHighEntropyPassword(16);

		expect(pwd1.length).toBe(16);
		expect(pwd2.length).toBe(16);
		expect(pwd1).not.toBe(pwd2);
		expect(/[A-Z]/.test(pwd1)).toBe(true);
		expect(/[a-z]/.test(pwd1)).toBe(true);
		expect(/[0-9]/.test(pwd1)).toBe(true);
		expect(/[^A-Za-z0-9]/.test(pwd1)).toBe(true);
	});

	it('generates memorable, diceware-style human friendly passphrases', () => {
		const phrase = generateReadablePassphrase(3);
		const parts = phrase.split('-');
		expect(parts.length).toBe(3);
		expect(parts[0].length).toBeGreaterThan(2);
		expect(parts[1].length).toBeGreaterThan(2);
		expect(/\d+/.test(parts[2])).toBe(true);
	});

	it('evaluates password strength and rejects weak passwords', () => {
		const weak = validatePasswordStrength('12345');
		expect(weak.isValid).toBe(false);
		expect(weak.score).toBeLessThan(2);
		expect(weak.feedback.length).toBeGreaterThan(0);

		const strong = validatePasswordStrength('Fulala-Dumpling-2026-SuperSec!');
		expect(strong.isValid).toBe(true);
		expect(strong.score).toBeGreaterThanOrEqual(4);
	});

	it('formats structured, tamper-evident credential audit records', () => {
		const record = formatCredentialAuditRecord({
			action: 'issue',
			actorEmail: 'owner@fulala.cz',
			targetEmail: 'waiter1@fulala.cz',
			targetRole: 'waiter',
			timestamp: 1771000000000,
		});

		expect(record.summary).toBe('Issued new credentials for waiter1@fulala.cz (waiter) by owner@fulala.cz');
		expect(record.action).toBe('issue');
		expect(record.actorEmail).toBe('owner@fulala.cz');
	});
});
