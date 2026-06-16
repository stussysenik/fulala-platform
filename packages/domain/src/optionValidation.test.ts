import { describe, expect, it } from 'vitest';
import {
	legacyToOptionGroups,
	validateSelections,
	type OptionGroupConfig,
} from './optionValidation.js';

const groups: OptionGroupConfig[] = [
	{ key: 'noodleType', values: ['thin', 'wide'], required: true },
	{ key: 'addOns', values: ['egg', 'chili'], required: false, multi: true },
];

describe('validateSelections', () => {
	it('passes a valid selection', () => {
		expect(validateSelections(groups, { noodleType: 'thin', addOns: ['egg'] })).toEqual([]);
	});

	it('flags a missing required group', () => {
		const issues = validateSelections(groups, { addOns: ['egg'] });
		expect(issues).toHaveLength(1);
		expect(issues[0]?.code).toBe('missing-required');
		expect(issues[0]?.groupKey).toBe('noodleType');
	});

	it('rejects an unknown value and an unknown group', () => {
		const issues = validateSelections(groups, { noodleType: 'curly', sauce: 'soy' });
		const codes = issues.map((i) => i.code).sort();
		expect(codes).toContain('unknown-value');
		expect(codes).toContain('unknown-group');
	});

	it('rejects multiple picks on a single-select group', () => {
		const issues = validateSelections(groups, { noodleType: ['thin', 'wide'] });
		expect(issues[0]?.code).toBe('multiple-not-allowed');
	});
});

describe('legacyToOptionGroups', () => {
	it('prefers explicit optionGroups when present', () => {
		expect(legacyToOptionGroups({ optionGroups: groups })).toBe(groups);
	});

	it('converts legacy drinkOptions into optional groups', () => {
		const result = legacyToOptionGroups({
			drinkOptions: {
				temperatures: ['hot', 'iced'],
				addOns: [{ name: 'boba', price: 15 }],
			},
		});
		expect(result.map((g) => g.key)).toEqual(['temperature', 'addOns']);
		expect(result.every((g) => g.required === false)).toBe(true);
	});
});
