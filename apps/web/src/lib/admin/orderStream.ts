import { BehaviorSubject, Observable, interval, map, shareReplay, distinctUntilChanged } from 'rxjs';

// ── RxJS order stream — the reactive backbone of the command center ─────────
// Wraps the Convex live query in an RxJS pipeline: ticks every second to
// re-band urgency against the clock, exposes the result as a shared observable.
// The Convex subscription pushes snapshots via `next()`; the pipeline does
// the time-based transformation so components just read `board$`.

export interface OrderRow {
  _id: string;
  dailyNumber: number | null;
  orderType: string;
  state: string;
  dueAt: number;
  total: number;
  itemCount: number;
  createdAt: number;
  urgency: 'later' | 'soon' | 'now' | 'overdue';
}

const HOUR = 60 * 60_000;

function computeUrgency(dueAt: number, now: number): OrderRow['urgency'] {
  const remaining = dueAt - now;
  if (remaining < 0) return 'overdue';
  if (remaining < HOUR) return 'now';
  if (remaining < 2 * HOUR) return 'soon';
  return 'later';
}

const URGENCY_RANK: Record<OrderRow['urgency'], number> = { overdue: 0, now: 1, soon: 2, later: 3 };

// Re-band + re-sort against the current clock. Pure — the UI and the query
// can only be a tick apart.
export function rebandOrders<T extends { dueAt: number }>(orders: T[], now: number): (T & { urgency: OrderRow['urgency'] })[] {
  return orders
    .map((o) => ({ ...o, urgency: computeUrgency(o.dueAt, now) }))
    .sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || a.dueAt - b.dueAt);
}

export class OrderStream {
  private raw$ = new BehaviorSubject<any[]>([]);

  // Re-banded, time-sorted output — shared so all subscribers get one pipeline.
  readonly orders$: Observable<any[]>;

  constructor() {
    this.orders$ = interval(1000).pipe(
      map(() => this.raw$.value),
      distinctUntilChanged((a, b) => a.length === b.length),
      map((orders) => rebandOrders(orders, Date.now())),
      shareReplay(1),
    );
  }

  // Push a fresh server snapshot (called by the Convex subscription).
  next(orders: any[]) {
    this.raw$.next(orders);
  }
}
