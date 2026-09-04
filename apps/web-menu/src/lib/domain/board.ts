import type { PaymentStatus } from './orderPayments';
import { promisedAt, urgencyOf, URGENCY_RANK, type Urgency } from './urgency';
import type { OrderStatus } from './orderStateMachine';
import type { OrderType, Fulfilment } from './orderType';

/**
 * The day strip above the board. Five numbers a manager reads without clicking:
 * how much is open, how much is late, what is landing this hour, and where the
 * money stands today.
 *
 * It is a fold over the rows the board already has, never a second derivation —
 * it is handed each row's urgency rather than recomputing it, so the strip and
 * the board cannot disagree about the same tick.
 */
export type DaySummary = {
	/** Orders on the board right now. */
	open: number;
	/** Of those, past their promise. */
	overdue: number;
	/** Of those, due inside the next hour (overdue ones are already late, not upcoming). */
	dueWithinHour: number;
	/** Money taken today, in CZK, over every order of the day — not only open ones. */
	settledToday: number;
	/** Money promised today and not yet taken. Refunded and cancelled orders owe nothing. */
	outstandingToday: number;
};

/** What the clock half of the strip reads off an open row. */
export type OpenRow = { dueAt: number; urgency: Urgency };

/** What the money half reads off every order of the day. */
export type MoneyRow = { total: number; paymentStatus: PaymentStatus; cancelled: boolean };

const HOUR = 60 * 60_000;

export function summariseDay(
	open: readonly OpenRow[],
	today: readonly MoneyRow[],
	now: number
): DaySummary {
	let overdue = 0;
	let dueWithinHour = 0;
	for (const row of open) {
		if (row.urgency === 'overdue') overdue += 1;
		else if (row.dueAt - now <= HOUR) dueWithinHour += 1;
	}

	let settledToday = 0;
	let outstandingToday = 0;
	for (const row of today) {
		if (row.cancelled) continue;
		if (row.paymentStatus === 'paid') settledToday += row.total;
		// `partial` counts wholly outstanding: the fold reports the status, not the
		// amount, and no database has ever produced one. When a split bill lands,
		// this is the line that needs the number, not a new branch.
		else if (row.paymentStatus !== 'refunded') outstandingToday += row.total;
	}

	return { open: open.length, overdue, dueWithinHour, settledToday, outstandingToday };
}

/**
 * One open order as the board renders it. The server ships this shape from
 * `orders:boardQuery`; `promisedAt` and `urgency` are re-derived here every
 * tick so a row goes overdue on screen the second it does in the world, not
 * when the next server update happens to arrive.
 */
export type BoardRow = {
	_id: string;
	dailyNumber: number | null;
	dayKey: string | null;
	channel: string;
	source: string;
	// Legacy orders predate the spine and may lack a type/fulfilment; both are
	// optional so the type is not stricter than what the server ships. A missing
	// orderType falls through every specific type filter and shows under "all".
	orderType?: OrderType;
	fulfilment?: Fulfilment;
	state: OrderStatus;
	dueAt: number;
	createdAt: number;
	promisedAt: number;
	urgency: Urgency;
	tableNumber: string | null;
	address: { line1: string; city: string } | null;
	contact: { name: string } | null;
	total: number;
	paymentStatus: PaymentStatus;
	itemCount: number;
};

/** What the server ships, before the clock is re-read against it. */
export type ServerRow = Omit<BoardRow, 'promisedAt' | 'urgency'>;

/**
 * Re-band and re-sort against the current clock, using the exact functions the
 * server used — so the board and `boardQuery` cannot drift into disagreement,
 * they can only be a tick apart.
 */
export function bandRows(
	rows: readonly ServerRow[],
	now: number,
	leadMinutes: number
): BoardRow[] {
	return rows
		.map((r) => {
			const promised = promisedAt(r.dueAt, r.createdAt, leadMinutes);
			return { ...r, promisedAt: promised, urgency: urgencyOf(promised, now, leadMinutes) };
		})
		.toSorted((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || a.dueAt - b.dueAt);
}
