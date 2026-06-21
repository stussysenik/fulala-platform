import { describe, expect, it } from 'vitest';
import {
	PAGE_FORMATS,
	aspectRatio,
	exportPixelSize,
	getFormat,
	getFormatOrDefault,
	mmToPx,
	pxToMm,
	DEFAULT_FORMAT_ID,
} from './formats';

describe('mm ↔ px conversion', () => {
	it('round-trips within rounding tolerance', () => {
		expect(pxToMm(mmToPx(210))).toBeCloseTo(210, 0);
	});

	it('A4 width (210mm) is ~794 CSS px at 96dpi', () => {
		expect(mmToPx(210)).toBe(794);
	});
});

describe('format catalogue', () => {
	it('every format has a unique id', () => {
		const ids = PAGE_FORMATS.map((f) => f.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('default is TV portrait 1080×1920', () => {
		const f = getFormat(DEFAULT_FORMAT_ID)!;
		expect(f.px).toEqual({ width: 1080, height: 1920 });
		expect(aspectRatio(f)).toBeCloseTo(9 / 16, 5);
	});

	it('getFormatOrDefault never returns null', () => {
		expect(getFormatOrDefault('does-not-exist').id).toBe(DEFAULT_FORMAT_ID);
	});
});

describe('exportPixelSize', () => {
	it('renders A4 at 300dpi → 2480×3508', () => {
		const a4 = getFormat('a4-portrait')!;
		expect(exportPixelSize(a4)).toEqual({ width: 2480, height: 3508 });
	});

	it('adds bleed on both edges when requested', () => {
		const a4 = getFormat('a4-portrait')!; // 3mm bleed
		const bled = exportPixelSize(a4, { withBleed: true });
		// (210 + 6) * 300 / 25.4 ≈ 2551
		expect(bled.width).toBe(2551);
	});

	it('scales screen formats by the retina factor', () => {
		const tv = getFormat('tv-portrait')!;
		expect(exportPixelSize(tv, { scale: 2 })).toEqual({ width: 2160, height: 3840 });
	});
});
