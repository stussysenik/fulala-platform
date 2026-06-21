/**
 * Order lifecycle — the single source of truth for which status transitions
 * are legal. Illegal transitions are unrepresentable: every mutation re-reads
 * the current status from the DB and calls {@link assertTransition} before
 * writing, so two staff can't drive the same order down two paths. The XState
 * client actor (optimistic UI) and the Convex mutation (authoritative) share
 * this one adjacency map, so they can never diverge.
 *
 * Lifecycle: draft → submitted → confirmed → preparing → ready → served →
 * completed, with `cancelled` reachable from any pre-completion state.
 * `completed` is guarded on payment settlement — you cannot close an unpaid
 * order.
 */

export const ORDER_STATUSES = [
  "draft",
  "submitted",
  "confirmed",
  "preparing",
  "ready",
  "served",
  "completed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Adjacency map: which statuses each status may move to. */
export const ALLOWED_TRANSITIONS: Readonly<
  Record<OrderStatus, readonly OrderStatus[]>
> = {
  draft: ["submitted", "cancelled"],
  submitted: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served", "cancelled"],
  served: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

/** Statuses where the order is still "live" on the kitchen board (`isOpen`). */
const OPEN_STATUSES: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  "submitted",
  "confirmed",
  "preparing",
  "ready",
  "served",
]);

export function isOpenStatus(status: OrderStatus): boolean {
  return OPEN_STATUSES.has(status);
}

export function isTerminal(status: OrderStatus): boolean {
  return status === "completed" || status === "cancelled";
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export class IllegalTransitionError extends Error {
  constructor(
    public readonly from: OrderStatus,
    public readonly to: OrderStatus,
  ) {
    super(`Illegal order transition: ${from} → ${to}`);
    this.name = "IllegalTransitionError";
  }
}

export class PaymentRequiredError extends Error {
  constructor() {
    super("Cannot complete an unsettled order");
    this.name = "PaymentRequiredError";
  }
}

/**
 * Assert a transition is legal AND, for completion, that payment is settled.
 * Throws {@link IllegalTransitionError} / {@link PaymentRequiredError} on
 * violation; returns the target status on success.
 */
export function assertTransition(
  from: OrderStatus,
  to: OrderStatus,
  opts?: { paymentSettled?: boolean },
): OrderStatus {
  if (!canTransition(from, to)) {
    throw new IllegalTransitionError(from, to);
  }
  if (to === "completed" && !(opts?.paymentSettled ?? false)) {
    throw new PaymentRequiredError();
  }
  return to;
}
