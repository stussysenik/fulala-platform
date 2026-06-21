import { describe, expect, it } from "vitest";
import {
  ALLOWED_TRANSITIONS,
  ORDER_STATUSES,
  IllegalTransitionError,
  PaymentRequiredError,
  assertTransition,
  isOpenStatus,
  isTerminal,
} from "./order";

describe("order lifecycle", () => {
  it("allows the happy path draft → … → completed (settled)", () => {
    expect(assertTransition("draft", "submitted")).toBe("submitted");
    expect(assertTransition("submitted", "confirmed")).toBe("confirmed");
    expect(assertTransition("confirmed", "preparing")).toBe("preparing");
    expect(assertTransition("preparing", "ready")).toBe("ready");
    expect(assertTransition("ready", "served")).toBe("served");
    expect(
      assertTransition("served", "completed", { paymentSettled: true }),
    ).toBe("completed");
  });

  it("rejects illegal jumps", () => {
    expect(() => assertTransition("draft", "completed")).toThrow(
      IllegalTransitionError,
    );
    expect(() => assertTransition("ready", "draft")).toThrow(
      IllegalTransitionError,
    );
  });

  it("refuses to complete an unsettled order", () => {
    expect(() => assertTransition("served", "completed")).toThrow(
      PaymentRequiredError,
    );
    expect(() =>
      assertTransition("served", "completed", { paymentSettled: false }),
    ).toThrow(PaymentRequiredError);
  });

  it("allows cancellation from any pre-completion state but not after", () => {
    for (const s of ORDER_STATUSES) {
      const canCancel = ALLOWED_TRANSITIONS[s].includes("cancelled");
      expect(canCancel).toBe(!isTerminal(s));
    }
  });

  it("marks the right statuses as open on the board", () => {
    expect(isOpenStatus("submitted")).toBe(true);
    expect(isOpenStatus("served")).toBe(true);
    expect(isOpenStatus("draft")).toBe(false);
    expect(isOpenStatus("completed")).toBe(false);
    expect(isOpenStatus("cancelled")).toBe(false);
  });

  it("terminal states have no outgoing transitions", () => {
    expect(ALLOWED_TRANSITIONS.completed).toHaveLength(0);
    expect(ALLOWED_TRANSITIONS.cancelled).toHaveLength(0);
  });
});
