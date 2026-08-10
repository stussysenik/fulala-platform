import { describe, it, expect } from 'vitest';
import {
  canTransitionReservation,
  assertReservationTransition,
  isReservationTerminal,
  isHeldExpired,
  canReserve,
  type Committed,
  type ScheduleConfig,
  type Slot,
} from './reservation';

// Reuse the same fixture shape slots.test.ts uses, so the two modules are
// proven against one consistent restaurant.
function cfg(overrides: Partial<ScheduleConfig> = {}): ScheduleConfig {
  return {
    open: '11:00',
    close: '22:00',
    slotMinutes: 30,
    closedDates: new Set(),
    capacity: { kitchen: { maxOrders: 10 }, totalTables: 5 },
    ...overrides,
  };
}

function committed(c: {
  orders?: Record<string, number>;
  reservations?: Record<string, number>;
}): Committed {
  return {
    orders: new Map(Object.entries(c.orders ?? {})),
    reservations: new Map(Object.entries(c.reservations ?? {})),
  };
}

const slot: Slot = { date: '2026-08-15', time: '18:00' };

describe('reservation state machine', () => {
  it('held → confirmed is legal (payment settled)', () => {
    expect(canTransitionReservation('held', 'confirmed')).toBe(true);
  });

  it('held → cancelled is legal (TTL release / guest cancel)', () => {
    expect(canTransitionReservation('held', 'cancelled')).toBe(true);
  });

  it('held → seated is ILLEGAL — must confirm first', () => {
    expect(canTransitionReservation('held', 'seated')).toBe(false);
  });

  it('confirmed → seated is legal on arrival', () => {
    expect(canTransitionReservation('confirmed', 'seated')).toBe(true);
  });

  it('confirmed → no_show is legal', () => {
    expect(canTransitionReservation('confirmed', 'no_show')).toBe(true);
  });

  it('seated → completed is legal', () => {
    expect(canTransitionReservation('seated', 'completed')).toBe(true);
  });

  it('staff booking: pending → confirmed is legal', () => {
    expect(canTransitionReservation('pending', 'confirmed')).toBe(true);
  });

  it('terminal statuses accept no outward move', () => {
    expect(isReservationTerminal('completed')).toBe(true);
    expect(isReservationTerminal('cancelled')).toBe(true);
    expect(isReservationTerminal('no_show')).toBe(true);
    expect(isReservationTerminal('held')).toBe(false);
    expect(isReservationTerminal('confirmed')).toBe(false);
  });

  it('assertReservationTransition throws on an illegal move and names both states', () => {
    expect(() => assertReservationTransition('held', 'seated')).toThrow(
      /held.*seated/,
    );
  });

  it('assertReservationTransition is a no-op on a legal move', () => {
    expect(() => assertReservationTransition('held', 'confirmed')).not.toThrow();
  });
});

describe('held-TTL expiry', () => {
  const TTL = 15 * 60 * 1000; // 15 minutes

  it('a held reservation past its window is expired', () => {
    const heldAt = 1_000_000;
    expect(isHeldExpired('held', heldAt, heldAt + TTL + 1, TTL)).toBe(true);
  });

  it('a held reservation inside its window is not yet expired', () => {
    const heldAt = 1_000_000;
    expect(isHeldExpired('held', heldAt, heldAt + TTL - 1, TTL)).toBe(false);
  });

  it('a held reservation with no heldAt never expires (defensive)', () => {
    expect(isHeldExpired('held', undefined, 9_000_000, TTL)).toBe(false);
  });

  it('a confirmed reservation never expires, even millennia later', () => {
    expect(isHeldExpired('confirmed', 1_000_000, 9_000_000_000, TTL)).toBe(false);
  });
});

describe('canReserve — the capacity-binding decision', () => {
  it('accepts when both table and kitchen capacity remain', () => {
    expect(canReserve(slot, committed({ reservations: { '2026-08-15T18:00': 1 } }), cfg())).toEqual({
      ok: true,
    });
  });

  it('rejects with reason "tables" when the house is full', () => {
    const full = canReserve(
      slot,
      committed({ reservations: { '2026-08-15T18:00': 5 } }),
      cfg(),
    );
    expect(full).toEqual({ ok: false, reason: 'tables' });
  });

  it('rejects with reason "kitchen" when the kitchen is at capacity', () => {
    const full = canReserve(
      slot,
      committed({ orders: { '2026-08-15T18:00': 10 } }),
      cfg(),
    );
    expect(full).toEqual({ ok: false, reason: 'kitchen' });
  });

  it('a full kitchen blocks reservations even with free tables', () => {
    const full = canReserve(
      slot,
      committed({ orders: { '2026-08-15T18:00': 10 }, reservations: { '2026-08-15T18:00': 1 } }),
      cfg(),
    );
    expect(full).toEqual({ ok: false, reason: 'kitchen' });
  });

  it('the last free table accepts exactly one more, then refuses the next', () => {
    // 4 of 5 tables held → one remains.
    const first = canReserve(
      slot,
      committed({ reservations: { '2026-08-15T18:00': 4 } }),
      cfg(),
    );
    expect(first.ok).toBe(true);
    // That reservation lands → 5 of 5 held.
    const second = canReserve(
      slot,
      committed({ reservations: { '2026-08-15T18:00': 5 } }),
      cfg(),
    );
    expect(second).toEqual({ ok: false, reason: 'tables' });
  });
});
