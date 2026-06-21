import { describe, expect, it } from 'vitest';
import {
	TYPE_ROLES,
	modularScale,
	scaleStyleToFrame,
	styleForRole,
	styleToCss,
} from './typography';

describe('modularScale', () => {
	it('step 0 is the base', () => {
		expect(modularScale(48, 0)).toBe(48);
	});
	it('climbs by the ratio', () => {
		expect(modularScale(48, 2, 1.25)).toBe(75); // 48 * 1.25^2 = 75
	});
});

describe('type roles', () => {
	it('every role has a positive size and sane leading', () => {
		for (const style of Object.values(TYPE_ROLES)) {
			expect(style.size).toBeGreaterThan(0);
			expect(style.leading).toBeGreaterThan(0.9);
		}
	});

	it('styleForRole returns an independent copy', () => {
		const a = styleForRole('headline');
		a.size = 999;
		expect(TYPE_ROLES.headline.size).not.toBe(999);
	});
});

describe('scaleStyleToFrame', () => {
	it('keeps reference-frame sizes unchanged at 1080', () => {
		const body = styleForRole('body');
		expect(scaleStyleToFrame(body, 1080).size).toBe(body.size);
	});
	it('halves sizes at a 540-wide frame', () => {
		const body = styleForRole('body');
		expect(scaleStyleToFrame(body, 540).size).toBe(Math.round(body.size / 2));
	});
	it('does not mutate em-relative metrics', () => {
		const body = styleForRole('body');
		const scaled = scaleStyleToFrame(body, 540);
		expect(scaled.tracking).toBe(body.tracking);
		expect(scaled.leading).toBe(body.leading);
	});
});

describe('styleToCss', () => {
	it('emits font + spacing declarations', () => {
		const css = styleToCss(styleForRole('label'));
		expect(css['letter-spacing']).toBe('0.14em');
		expect(css['text-transform']).toBe('uppercase');
	});
	it('omits max-width when measure is 0', () => {
		expect(styleToCss(styleForRole('price'))['max-width']).toBeUndefined();
	});

	it('balances headings and prettifies body (widow/orphan control)', () => {
		expect(styleToCss(styleForRole('display'))['text-wrap']).toBe('balance');
		expect(styleToCss(styleForRole('body'))['text-wrap']).toBe('pretty');
	});

	it('uses tabular figures for prices, proportional+ligatures for body', () => {
		expect(styleToCss(styleForRole('price'))['font-feature-settings']).toContain('"tnum"');
		expect(styleToCss(styleForRole('body'))['font-feature-settings']).toContain('"liga"');
	});
});
