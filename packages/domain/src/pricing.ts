/**
 * Order pricing — turns priced lines into per-line and order totals. VAT is
 * summed from rounded per-line values (not round-at-end) so every receipt line
 * reconciles to the order total. The cart UI and the Convex mutation import
 * this same function, so a customer is never quoted a total the backend then
 * disputes. Per-line `vatRateBps` lets mixed-rate orders (12 % food + 21 %
 * drink) stay itemizable and correct.
 */
import type { Cents } from "./money";
import { addCents, mulCents, sumCents } from "./money";
import type { BasisPoints, VatConfig } from "./vat";
import { DEFAULT_VAT, addedVat, includedVat } from "./vat";

export interface PricedLine {
  /** Gross unit price in Cents (menu price; VAT-inclusive in inclusive mode). */
  unitPrice: Cents;
  quantity: number;
  /** Per-unit paid add-ons (modifier price deltas), added before ×quantity. */
  addOns?: readonly Cents[];
  /** Per-line VAT override in basis points; falls back to the order rate. */
  vatRateBps?: BasisPoints;
}

export interface LineTotals {
  lineSubtotal: Cents;
  lineTax: Cents;
  lineTotal: Cents;
  vatRateBps: BasisPoints;
}

export interface OrderTotals {
  subtotal: Cents;
  tax: Cents;
  total: Cents;
  lines: LineTotals[];
}

export function priceLine(line: PricedLine, vat: VatConfig): LineTotals {
  const addOns = sumCents(line.addOns ?? []);
  const unit = addCents(line.unitPrice, addOns);
  const gross = mulCents(unit, line.quantity);
  const rateBps = line.vatRateBps ?? vat.rateBps;

  if (vat.mode === "inclusive") {
    return {
      lineSubtotal: gross,
      lineTax: includedVat(gross, rateBps),
      lineTotal: gross,
      vatRateBps: rateBps,
    };
  }
  const lineTax = addedVat(gross, rateBps);
  return {
    lineSubtotal: gross,
    lineTax,
    lineTotal: addCents(gross, lineTax),
    vatRateBps: rateBps,
  };
}

export function priceOrder(
  lines: readonly PricedLine[],
  vat: VatConfig = DEFAULT_VAT,
): OrderTotals {
  const priced = lines.map((line) => priceLine(line, vat));
  return {
    subtotal: sumCents(priced.map((l) => l.lineSubtotal)),
    tax: sumCents(priced.map((l) => l.lineTax)),
    total: sumCents(priced.map((l) => l.lineTotal)),
    lines: priced,
  };
}
