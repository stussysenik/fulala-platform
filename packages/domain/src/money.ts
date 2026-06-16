/**
 * Money — branded integer minor units (haléř), the single representation for
 * every amount in the domain.
 *
 * Why a brand (design D3): floating-point crowns silently accumulate rounding
 * error, and a bare `number` lets a quantity, a price, and a table id all mix
 * freely. `Cents` is a compile-time tag — `42` is not a `Cents`, only
 * `cents(42)` is — so passing the wrong number into a money slot fails to
 * type-check instead of mischarging a customer.
 *
 * Why haléř (1/100 CZK) not whole crowns: the till rounds to whole crowns, but
 * VAT extraction and bill-splitting need a sub-unit to stay exact before the
 * final round. Storing minor units keeps all intermediate math integer.
 *
 * Learner's note: this is the "branded primitive" pattern — a zero-cost
 * nominal type over a structural one. The brand exists only in the type system;
 * at runtime a `Cents` *is* a `number`, so there is no boxing or wrapper cost.
 */

declare const CentsBrand: unique symbol;

/** An integer amount of money in haléř (1 CZK = 100). Compile-time tagged. */
export type Cents = number & { readonly [CentsBrand]: 'Cents' };

/** The number of haléř in one Czech crown. */
export const HALER_PER_CZK = 100;

/**
 * Brand a raw integer as `Cents`. Throws on non-integer / non-finite input so a
 * fractional haléř can never enter the system.
 */
export function cents(value: number): Cents {
	if (!Number.isInteger(value)) {
		throw new Error(`Cents must be an integer number of haléř, got ${value}`);
	}
	return value as Cents;
}

/** Whole crowns → `Cents`. `fromCzk(149)` = 14900 haléř. */
export function fromCzk(czk: number): Cents {
	return cents(Math.round(czk * HALER_PER_CZK));
}

/** `Cents` → whole crowns, rounded to the nearest crown (till presentation). */
export function toCzk(amount: Cents): number {
	return Math.round(amount / HALER_PER_CZK);
}

/** Sum any number of `Cents`. Empty sum is zero. */
export function addCents(...amounts: Cents[]): Cents {
	return cents(amounts.reduce((sum, a) => sum + a, 0));
}

/** Multiply a money amount by an integer quantity. */
export function mulCents(amount: Cents, quantity: number): Cents {
	if (!Number.isInteger(quantity)) {
		throw new Error(`Quantity must be an integer, got ${quantity}`);
	}
	return cents(amount * quantity);
}

/** The additive identity, pre-branded for convenience. */
export const ZERO: Cents = cents(0);
