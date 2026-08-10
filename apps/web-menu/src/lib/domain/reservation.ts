/**
 * Reservation state machine + capacity-binding decision.
 *
 * A reservation is not an order — it is a hold on a table for a slot. It has
 * its own lifecycle, independent of the order lifecycle, and the two meet at
 * exactly one seam: the binding mutation writes a `held` reservation and an
 * `active` order in the *same* transaction, and the settlement webhook later
 * confirms the reservation. This module holds the rules for the reservation
 * side only; the order side lives in orderStateMachine.ts and never the two
 * files branch on each other.
 *
 * Lifecycle:
 *
 *   held ──▶ confirmed ──▶ seated ──▶ completed
 *     │            │
 *     └────────────┴──▶ no_show
 *     │
 *     └──▶ cancelled            (TTL release, guest self-cancel, staff cancel)
 *
 *   pending ──▶ confirmed ──▶ …   (staff-entered booking, no payment yet)
 *      │
 *      └──▶ cancelled
 *
 * `held` is the reserve-and-prepay start state: a guest has picked a table and
 * slot but not yet paid. It becomes `confirmed` only when payment settles. A
 * held reservation that never pays is released by the TTL job (`heldAt` +
 * window) and never lingers as confirmed. `pending` is the staff/phone path —
 * no hold on kitchen capacity until confirmed.
 *
 * Pure TS, zero Convex/Svelte imports. The binding mutation in
 * convex/reservations.ts and the TTL release job both call `canReserve` /
 * `assertReservationTransition`, so the rule runs in one place and is unit-
 * testable without a database.
 */

import { remainingKitchen, remainingTables } from './slots';
import type { Committed, ScheduleConfig, Slot } from './slots';

// Re-exported so callers (the binding mutation, the guest surface, the tests)
// take every slot concept through this module's surface rather than reaching
// into slots.ts directly — one import line, one source.
export type { Committed, ScheduleConfig, Slot };

export type ReservationStatus =
	| 'pending'
	| 'held'
	| 'confirmed'
	| 'seated'
	| 'completed'
	| 'cancelled'
	| 'no_show';

export const RESERVATION_STATUSES: readonly ReservationStatus[] = [
	'pending',
	'held',
	'confirmed',
	'seated',
	'completed',
	'cancelled',
	'no_show',
];

const TRANSITIONS: Record<ReservationStatus, readonly ReservationStatus[]> = {
	pending: ['confirmed', 'cancelled'],
	held: ['confirmed', 'cancelled'],
	confirmed: ['seated', 'no_show', 'cancelled'],
	seated: ['completed'],
	completed: [],
	cancelled: [],
	no_show: [],
};

export function canTransitionReservation(from: ReservationStatus, to: ReservationStatus): boolean {
	return TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertReservationTransition(from: ReservationStatus, to: ReservationStatus): void {
	if (!canTransitionReservation(from, to)) {
		throw new Error(
			`Illegal reservation transition: ${from} → ${to}. Allowed from ${from}: ${
				TRANSITIONS[from]?.join(', ') || '(none — terminal status)'
			}`,
		);
	}
}

export function isReservationTerminal(status: ReservationStatus): boolean {
	return TRANSITIONS[status].length === 0;
}

/**
 * A held reservation expires once `now` passes `heldAt + ttlMs`. Only `held`
 * reservations expire — a confirmed booking holds its table until the guest is
 * seated or marked no-show, and is never reaped by the TTL job. A missing
 * `heldAt` is treated as "not expired" defensively: we never release a hold we
 * cannot prove is stale.
 */
export function isHeldExpired(
	status: ReservationStatus,
	heldAt: number | undefined,
	now: number,
	ttlMs: number,
): boolean {
	if (status !== 'held') return false;
	if (heldAt === undefined) return false;
	return now - heldAt > ttlMs;
}

/** Why a reservation could not be bound — the refusal the guest sees. */
export type CapacityReason = 'tables' | 'kitchen';

export type ReserveDecision =
	| { ok: true }
	| { ok: false; reason: CapacityReason };

/**
 * The single capacity-binding decision. A reserve-and-prepay booking consumes
 * one table AND one kitchen slot (the order will be cooked to that time), so
 * BOTH must be free. Reads the one truth in slots.ts, so a prepaid preorder
 * and a reservation cannot together overcommit the restaurant. The binding
 * mutation calls this *inside* the transaction right before it writes, so a
 * concurrent booking that took the last place makes this throw and the whole
 * thing aborts — no half-state.
 */
export function canReserve(slot: Slot, committed: Committed, cfg: ScheduleConfig): ReserveDecision {
	if (remainingTables(slot, committed, cfg) <= 0) return { ok: false, reason: 'tables' };
	if (remainingKitchen(slot, committed, cfg) <= 0) return { ok: false, reason: 'kitchen' };
	return { ok: true };
}
