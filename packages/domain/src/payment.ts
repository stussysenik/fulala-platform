/**
 * Payment lifecycle — a parallel region of the order. Money truth is never
 * optimistic: a payment becomes settled only when the gateway confirms (via
 * webhook) or a staff member records pay-at-counter. The order's COMPLETE
 * transition is guarded on this (see {@link import("./order").assertTransition}).
 */

export const PAYMENT_STATUSES = [
  "unpaid",
  "authorizing",
  "authorized",
  "capturing",
  "captured",
  "settled",
  "failed",
  "refunded",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_TRANSITIONS: Readonly<
  Record<PaymentStatus, readonly PaymentStatus[]>
> = {
  unpaid: ["authorizing", "settled", "failed"], // direct → settled = pay-at-counter
  authorizing: ["authorized", "failed"],
  authorized: ["capturing", "failed"],
  capturing: ["captured", "failed"],
  captured: ["settled", "refunded"],
  settled: ["refunded"],
  failed: ["authorizing", "unpaid"],
  refunded: [],
};

/** How a settled order got paid — recorded on the order. */
export type SettlementMethod = "online" | "counter";

/** A captured-or-settled payment satisfies the order completion guard. */
export function isSettled(status: PaymentStatus): boolean {
  return status === "settled" || status === "captured";
}

export function canPaymentTransition(
  from: PaymentStatus,
  to: PaymentStatus,
): boolean {
  return PAYMENT_TRANSITIONS[from].includes(to);
}
