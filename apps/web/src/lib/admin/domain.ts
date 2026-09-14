import { Effect, pipe } from 'effect';

// ── Effect.ts domain layer — pure command center logic ───────────────────────
// The decision-making about what to show, what to count, what to warn about.
// All pure, all composable, all testable without a DOM or a database.

export interface OrderMetrics {
  active: number;
  preparing: number;
  ready: number;
  totalToday: number;
}

export interface MenuMetrics {
  available: number;
  unavailable: number;
  total: number;
}

// Count orders by their live state. A dine-in in `preparing` counts as
// "preparing", not "active" — the kitchen has started it.
export function computeOrderMetrics(
  orders: { state: string }[],
): OrderMetrics {
  let active = 0;
  let preparing = 0;
  let ready = 0;
  for (const o of orders) {
    if (o.state === 'submitted') active++;
    else if (o.state === 'preparing') preparing++;
    else if (o.state === 'ready') ready++;
  }
  return { active, preparing, ready, totalToday: orders.length };
}

// Effect-wrapped: compute metrics from a possibly-null board snapshot.
// Returns a failing effect if no data yet, so callers can branch cleanly.
export const metricsFromBoard = (
  orders: { state: string }[] | undefined,
): Effect.Effect<OrderMetrics, Error> =>
  pipe(
    Effect.succeed(orders),
    Effect.flatMap((o) =>
      o
        ? Effect.succeed(computeOrderMetrics(o))
        : Effect.fail(new Error('No board data')),
    ),
  );

// Quick-action links — the command center's operations grid. Each maps to an
// admin route. Effect.ts isn't strictly needed here but keeps the module
// consistent: everything command-center-domain goes through this file.
export interface QuickAction {
  href: string;
  label: string;
  desc: string;
  icon: string;
  accent: string;
}

export const quickActions: QuickAction[] = [
  { href: '/admin/board', label: 'Order Board', desc: 'Kitchen display', icon: '👨‍🍳', accent: 'bg-red-100 text-red-600' },
  { href: '/admin/order-entry', label: 'Walk-in', desc: 'Counter & phone orders', icon: '🛍️', accent: 'bg-orange-100 text-orange-600' },
  { href: '/admin/menu', label: 'Menu', desc: 'Edit dishes & prices', icon: '📋', accent: 'bg-purple-100 text-purple-600' },
  { href: '/admin/qr-codes', label: 'QR Codes', desc: 'Table codes', icon: '📱', accent: 'bg-blue-100 text-blue-600' },
  { href: '/admin/seating', label: 'Seating', desc: 'Floor plan & tables', icon: '🪑', accent: 'bg-green-100 text-green-600' },
  { href: '/admin/reservations', label: 'Reservations', desc: 'Bookings', icon: '📅', accent: 'bg-yellow-100 text-yellow-600' },
  { href: '/admin/analytics', label: 'Analytics', desc: 'Sales & trends', icon: '📈', accent: 'bg-indigo-100 text-indigo-600' },
  { href: '/admin/history', label: 'History', desc: 'Order ledger', icon: '🕘', accent: 'bg-gray-100 text-gray-600' },
];
