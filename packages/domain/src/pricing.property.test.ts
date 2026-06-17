/**
 * Property-based money invariants (spec: commerce-verification — "Property-based
 * domain invariants"). Where the example tests check chosen values, these assert
 * the laws that must hold for ALL generated inputs: money is conserved, never
 * fractional, never negative; VAT is internally consistent; bill-split shares
 * sum exactly to the total. fast-check shrinks any counterexample to its minimal
 * form, so a violation is reported as the smallest breaking input.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cents, fromCzk, toCzk, addCents, mulCents, type Cents } from './money.js';
import { computeTotals, lineTotal, includedVat, type PricedLine, type VatConfig } from './pricing.js';
import { splitBill } from './billSplit.js';

// Bounded so products stay well inside Number.MAX_SAFE_INTEGER.
const haler = fc.nat({ max: 5_000_00 }); // up to 5,000 CZK in haléř
const qty = fc.integer({ min: 1, max: 50 });
const rate = fc.constantFrom(0, 0.1, 0.12, 0.15, 0.21);

const lineArb: fc.Arbitrary<PricedLine> = fc.record({
	unitPrice: haler.map((n) => cents(n)),
	quantity: qty,
	addOnPrices: fc.array(haler.map((n) => cents(n)), { maxLength: 4 }),
});

const isInt = (n: number) => Number.isInteger(n);

describe('money — branded integer invariants', () => {
	it('addCents/mulCents stay integer and match plain arithmetic', () => {
		fc.assert(
			fc.property(haler, haler, qty, (a, b, q) => {
				const sum = addCents(cents(a), cents(b));
				const prod = mulCents(cents(a), q);
				expect(isInt(sum)).toBe(true);
				expect(sum).toBe(a + b);
				expect(isInt(prod)).toBe(true);
				expect(prod).toBe(a * q);
			})
		);
	});

	it('toCzk(fromCzk(n)) round-trips for whole crowns', () => {
		fc.assert(
			fc.property(fc.nat({ max: 100_000 }), (czk) => {
				expect(toCzk(fromCzk(czk))).toBe(czk);
			})
		);
	});
});

describe('pricing — totals are conserved and never fractional', () => {
	it('subtotal equals the sum of line totals, and all amounts are non-negative integers', () => {
		fc.assert(
			fc.property(fc.array(lineArb, { minLength: 1, maxLength: 12 }), rate, fc.boolean(), (lines, r, incl) => {
				const vat: VatConfig = { rate: r, mode: incl ? 'inclusive' : 'exclusive' };
				const totals = computeTotals(lines, vat);
				const sumLines = lines.reduce((s, l) => s + lineTotal(l), 0);
				expect(totals.subtotal).toBe(sumLines);
				for (const v of [totals.subtotal, totals.tax, totals.total]) {
					expect(isInt(v)).toBe(true);
					expect(v).toBeGreaterThanOrEqual(0);
				}
			})
		);
	});

	it('VAT is internally consistent for both modes', () => {
		fc.assert(
			fc.property(fc.array(lineArb, { minLength: 1, maxLength: 12 }), rate, fc.boolean(), (lines, r, incl) => {
				const vat: VatConfig = { rate: r, mode: incl ? 'inclusive' : 'exclusive' };
				const { subtotal, tax, total } = computeTotals(lines, vat);
				if (incl) {
					// Inclusive: customer pays the menu price; tax is the portion inside it.
					expect(total).toBe(subtotal);
					expect(tax).toBe(includedVat(subtotal, r));
					expect(tax).toBeLessThanOrEqual(total);
				} else {
					// Exclusive: net + tax == gross, to the haléř.
					expect(total).toBe(subtotal + tax);
				}
			})
		);
	});
});

describe('bill split — shares sum exactly to the total', () => {
	it('no haléř is created or lost, and shares are fair (max-min ≤ 1)', () => {
		fc.assert(
			fc.property(fc.nat({ max: 10_000_00 }).map((n) => cents(n)), fc.integer({ min: 1, max: 60 }), (total, people) => {
				const shares = splitBill(total, people);
				const sum = shares.reduce((s, x) => s + x, 0);
				expect(sum).toBe(total); // conservation
				for (const s of shares) {
					expect(isInt(s)).toBe(true);
					expect(s).toBeGreaterThanOrEqual(0);
				}
				if (people >= 2) {
					expect(shares.length).toBe(people);
					expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
				} else {
					expect(shares).toEqual([total]);
				}
			})
		);
	});
});
