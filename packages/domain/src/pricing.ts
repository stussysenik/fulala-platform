/**
 * Order pricing — line totals, VAT, rounding. Pure TS: the Convex mutations and
 * the cart UI import the same arithmetic, so the customer never sees a total the
 * backend then computes differently (the server stays authoritative — it
 * recomputes from this module and never trusts client-supplied totals).
 *
 * Money convention: integer `Cents` (haléř) end to end (see `money.ts`). All
 * rounding happens here and nowhere else.
 *
 * Ported from `apps/web-menu/src/lib/domain/pricing.ts`, re-based onto `Cents`
 * and re-defaulted to the canonical CZ food VAT (design F3 fix: was 21% on the
 * site / 10% on the menu; the correct reduced rate for restaurant food is 12%).
 */

import { cents, mulCents, type Cents, ZERO } from './money.js';

export interface VatConfig {
	/** e.g. 0.12 for 12 %. */
	rate: number;
	/**
	 * 'inclusive': menu prices already contain VAT — the customer pays the menu
	 * price and `tax` reports the VAT portion inside it (standard Czech receipts).
	 * 'exclusive': VAT is added on top of menu prices.
	 */
	mode: 'inclusive' | 'exclusive';
}

/**
 * Canonical default: 12 % VAT, inclusive. CZ reduced rate for prepared food;
 * menu prices are gross (what the guest pays), tax is the portion inside.
 */
export const DEFAULT_VAT_CONFIG: VatConfig = { rate: 0.12, mode: 'inclusive' };

export interface PricedLine {
	unitPrice: Cents;
	quantity: number;
	/** Per-unit add-on prices (e.g. paid extras), added before multiplying. */
	addOnPrices?: Cents[];
}

export interface OrderTotals {
	subtotal: Cents;
	tax: Cents;
	total: Cents;
}

export function lineTotal(line: PricedLine): Cents {
	const addOns = (line.addOnPrices ?? []).reduce<number>((sum, p) => sum + p, 0);
	return mulCents(cents(line.unitPrice + addOns), line.quantity);
}

/** VAT contained in a gross (VAT-inclusive) amount: gross − gross / (1 + rate). */
export function includedVat(gross: Cents, rate: number): Cents {
	return cents(Math.round(gross - gross / (1 + rate)));
}

export function computeTotals(
	lines: PricedLine[],
	vat: VatConfig = DEFAULT_VAT_CONFIG
): OrderTotals {
	const subtotal = lines.reduce<Cents>((sum, line) => cents(sum + lineTotal(line)), ZERO);

	if (vat.mode === 'inclusive') {
		return { subtotal, tax: includedVat(subtotal, vat.rate), total: subtotal };
	}

	const tax = cents(Math.round(subtotal * vat.rate));
	return { subtotal, tax, total: cents(subtotal + tax) };
}

/** Parse a stored `vat-config` settings value, falling back to the canonical default. */
export function parseVatConfig(value: unknown): VatConfig {
	if (
		typeof value === 'object' &&
		value !== null &&
		typeof (value as VatConfig).rate === 'number' &&
		(value as VatConfig).rate >= 0 &&
		(value as VatConfig).rate < 1 &&
		((value as VatConfig).mode === 'exclusive' || (value as VatConfig).mode === 'inclusive')
	) {
		return { rate: (value as VatConfig).rate, mode: (value as VatConfig).mode };
	}
	return DEFAULT_VAT_CONFIG;
}
