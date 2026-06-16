import { describe, expect, it } from 'vitest';
import { fromCzk } from './money.js';
import {
	computeTotals,
	DEFAULT_VAT_CONFIG,
	includedVat,
	lineTotal,
	parseVatConfig,
	type PricedLine,
} from './pricing.js';

describe('pricing', () => {
	it('defaults to 12% inclusive (CZ food rate — F3 fix)', () => {
		expect(DEFAULT_VAT_CONFIG).toEqual({ rate: 0.12, mode: 'inclusive' });
	});

	it('lineTotal adds per-unit add-ons before multiplying', () => {
		const line: PricedLine = { unitPrice: fromCzk(100), quantity: 2, addOnPrices: [fromCzk(15)] };
		expect(lineTotal(line)).toBe(fromCzk(230)); // (100+15)*2
	});

	it('inclusive VAT reports the portion inside the gross, total unchanged', () => {
		const lines: PricedLine[] = [{ unitPrice: fromCzk(112), quantity: 1 }];
		const totals = computeTotals(lines); // default 12% inclusive
		expect(totals.subtotal).toBe(fromCzk(112));
		expect(totals.total).toBe(fromCzk(112)); // guest pays the menu price
		expect(totals.tax).toBe(includedVat(fromCzk(112), 0.12)); // 12 of 112
	});

	it('exclusive VAT adds tax on top', () => {
		const lines: PricedLine[] = [{ unitPrice: fromCzk(100), quantity: 1 }];
		const totals = computeTotals(lines, { rate: 0.12, mode: 'exclusive' });
		expect(totals.subtotal).toBe(fromCzk(100));
		expect(totals.tax).toBe(fromCzk(12));
		expect(totals.total).toBe(fromCzk(112));
	});

	it('parseVatConfig falls back to the canonical default on junk', () => {
		expect(parseVatConfig(null)).toEqual(DEFAULT_VAT_CONFIG);
		expect(parseVatConfig({ rate: 5, mode: 'inclusive' })).toEqual(DEFAULT_VAT_CONFIG);
		expect(parseVatConfig({ rate: 0.21, mode: 'exclusive' })).toEqual({
			rate: 0.21,
			mode: 'exclusive',
		});
	});
});
