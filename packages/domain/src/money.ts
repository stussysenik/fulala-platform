/**
 * Money — integer minor units (haléř, 1/100 CZK), branded so a raw `number`
 * can never be passed where money is expected. All restaurant arithmetic runs
 * in `Cents`; only formatting ever produces a human string. A stray float or a
 * dollars/cents mixup becomes a compile error, not a refund ticket.
 */

declare const CentsBrand: unique symbol;

/** Integer haléř. `100 Cents = 1 CZK`. Construct via {@link cents} or {@link czk}. */
export type Cents = number & { readonly [CentsBrand]: never };

/** Brand an already-integer minor-unit value (throws on non-integers). */
export function cents(value: number): Cents {
  if (!Number.isInteger(value)) {
    throw new RangeError(`Cents must be an integer haléř value, got ${value}`);
  }
  return value as Cents;
}

export const ZERO: Cents = 0 as Cents;

/** Whole (or fractional) CZK → Cents. `czk(185) === 18500`. */
export function czk(crowns: number): Cents {
  return cents(Math.round(crowns * 100));
}

export function addCents(a: Cents, b: Cents): Cents {
  return (a + b) as Cents;
}

export function subCents(a: Cents, b: Cents): Cents {
  return (a - b) as Cents;
}

/** Multiply money by an integer count (quantities are counts, not money). */
export function mulCents(amount: Cents, quantity: number): Cents {
  if (!Number.isInteger(quantity)) {
    throw new RangeError(`quantity must be an integer, got ${quantity}`);
  }
  return (amount * quantity) as Cents;
}

export function sumCents(amounts: readonly Cents[]): Cents {
  return amounts.reduce<Cents>((total, n) => (total + n) as Cents, ZERO);
}

/** Cents → whole crowns as a number (for display/conversion only). */
export function toCrowns(amount: Cents): number {
  return amount / 100;
}
