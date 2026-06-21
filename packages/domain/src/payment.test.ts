import { describe, expect, it } from "vitest";
import { canPaymentTransition, isSettled } from "./payment";
import { splitBill } from "./bill-split";
import { czk } from "./money";

describe("payment lifecycle", () => {
  it("allows pay-at-counter to settle directly from unpaid", () => {
    expect(canPaymentTransition("unpaid", "settled")).toBe(true);
  });

  it("walks the online capture path", () => {
    expect(canPaymentTransition("unpaid", "authorizing")).toBe(true);
    expect(canPaymentTransition("authorizing", "authorized")).toBe(true);
    expect(canPaymentTransition("authorized", "capturing")).toBe(true);
    expect(canPaymentTransition("capturing", "captured")).toBe(true);
  });

  it("treats captured and settled as satisfying the order guard", () => {
    expect(isSettled("captured")).toBe(true);
    expect(isSettled("settled")).toBe(true);
    expect(isSettled("unpaid")).toBe(false);
    expect(isSettled("failed")).toBe(false);
  });

  it("cannot transition out of a refund", () => {
    expect(canPaymentTransition("refunded", "settled")).toBe(false);
  });
});

describe("bill split", () => {
  it("splits without losing a single haléř", () => {
    const shares = splitBill(czk(100), 3); // 10000 / 3
    expect(shares.reduce((a, b) => a + b, 0)).toBe(10000);
    expect(shares).toEqual([3334, 3333, 3333]);
  });
});
