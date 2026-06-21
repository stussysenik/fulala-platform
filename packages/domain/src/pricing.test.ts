import { describe, expect, it } from "vitest";
import { czk } from "./money";
import { priceOrder } from "./pricing";
import { DEFAULT_VAT, includedVat } from "./vat";

describe("VAT (12 % inclusive, integer haléř)", () => {
  it("extracts the contained VAT from a 185 Kč gross price", () => {
    // 18500 − round(18500 × 10000 / 11200) = 18500 − 16518 = 1982 haléř
    expect(includedVat(czk(185), 1200)).toBe(1982);
  });

  it("uses the canonical 12 % inclusive default", () => {
    expect(DEFAULT_VAT).toEqual({ rateBps: 1200, mode: "inclusive" });
  });
});

describe("priceOrder", () => {
  it("sums per-line gross and contained tax (inclusive)", () => {
    const totals = priceOrder([
      { unitPrice: czk(185), quantity: 2 }, // 37000 gross
      { unitPrice: czk(60), quantity: 1 }, //  6000 gross
    ]);
    expect(totals.subtotal).toBe(43000);
    expect(totals.total).toBe(43000); // inclusive: total == gross subtotal
    // per-line tax: includedVat(37000)=3964, includedVat(6000)=643 → 4607
    expect(totals.tax).toBe(includedVat(czk(370), 1200) + includedVat(czk(60), 1200));
    expect(totals.tax).toBe(4607);
  });

  it("supports per-line add-ons and mixed VAT rates (12 % food + 21 % drink)", () => {
    const totals = priceOrder([
      { unitPrice: czk(120), quantity: 1, addOns: [czk(15)] }, // 13500 @ 12 %
      { unitPrice: czk(50), quantity: 2, vatRateBps: 2100 }, // 10000 @ 21 %
    ]);
    expect(totals.subtotal).toBe(23500);
    expect(totals.lines[0]?.lineSubtotal).toBe(13500);
    expect(totals.lines[1]?.vatRateBps).toBe(2100);
  });

  it("reconciles: sum of line totals equals the order total", () => {
    const totals = priceOrder([
      { unitPrice: czk(99), quantity: 3 },
      { unitPrice: czk(149), quantity: 1 },
    ]);
    const lineSum = totals.lines.reduce((s, l) => s + l.lineTotal, 0);
    expect(lineSum).toBe(totals.total);
  });
});
