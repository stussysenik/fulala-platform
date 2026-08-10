/**
 * Slots — the capacity truth for time-slotted fulfilment.
 *
 * A prepaid preorder and a reserved table both consume the same two finite
 * things: kitchen capacity (orders per slot) and table capacity (tables per
 * slot). Both are counted here, from committed counts the shell passes in, so
 * the two flows can never together commit the restaurant to more than it can
 * serve. This is the one truth the preorder flow and the reservation flow both
 * read — there is no second implementation for either.
 *
 * Pure TS, zero Convex imports. The shell counts committed orders /
 * reservations for a slot from the database and hands the counts here; this
 * module never touches the DB, so it is unit-testable and so the guest picker
 * and the staff planner cannot disagree.
 *
 * Extended from the kitchen-half introduced by `open-preorder-pickup` with the
 * table half and the `calendarForRange` projection — same module, same tests.
 */

/** One bookable point in time: an ISO date plus an "HH:mm" slot start. */
export interface Slot {
	date: string;
	time: string;
}

/** Stable, unique key for a slot — the map key committed counts are stored under. */
export function slotKey(slot: Slot): string {
	return `${slot.date}T${slot.time}`;
}

/** Per-slot capacity limits, configured once by the restaurant. */
export interface CapacityConfig {
	kitchen: {
		/** How many orders the kitchen can handle in a single slot. */
		maxOrders: number;
	};
	/** Total bookable tables in the house. */
	totalTables: number;
}

/** Operating hours and slot cadence — the shape of a service day. */
export interface ScheduleConfig {
	/** First bookable slot, "HH:mm". */
	open: string;
	/** Service closes at this time; no slot starts at or past it. */
	close: string;
	/** Length of one slot in minutes. */
	slotMinutes: number;
	/** ISO dates the restaurant is fully closed (holidays, events). */
	closedDates: ReadonlySet<string>;
	capacity: CapacityConfig;
}

/** Committed demand the shell counted for the slots in range, keyed by `slotKey`. */
export interface Committed {
	/** slotKey -> count of committed (paid/held) orders drawing kitchen capacity. */
	orders: Map<string, number>;
	/**
	 * slotKey -> count of committed (held/confirmed) reservations holding a table.
	 * Each reservation holds exactly one table.
	 */
	reservations: Map<string, number>;
}

const timeToMinutes = (t: string): number => {
	const [h, m] = t.split(':').map(Number);
	return h * 60 + m;
};

const minutesToTime = (minutes: number): string => {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

/**
 * The bookable start times for one date, from `open` up to but not past `close`
 * in `slotMinutes` steps. A closed date yields nothing. Pure string math — no
 * timezone conversion — so a day the clocks change counts the same slots as any
 * other. The shell decides what `open`/`close` mean; this just steps.
 */
export function generateSlots(date: string, cfg: ScheduleConfig): Slot[] {
	if (cfg.closedDates.has(date)) return [];
	const start = timeToMinutes(cfg.open);
	const end = timeToMinutes(cfg.close);
	const step = cfg.slotMinutes;
	const slots: Slot[] = [];
	for (let minutes = start; minutes < end; minutes += step) {
		slots.push({ date, time: minutesToTime(minutes) });
	}
	return slots;
}

/** How many more orders the kitchen can take for a slot. Never negative. */
export function remainingKitchen(slot: Slot, committed: Committed, cfg: ScheduleConfig): number {
	const n = committed.orders.get(slotKey(slot)) ?? 0;
	return Math.max(0, cfg.capacity.kitchen.maxOrders - n);
}

/** How many more tables can be held for a slot. Never negative. */
export function remainingTables(slot: Slot, committed: Committed, cfg: ScheduleConfig): number {
	const n = committed.reservations.get(slotKey(slot)) ?? 0;
	return Math.max(0, cfg.capacity.totalTables - n);
}

export interface CalendarSlot {
	time: string;
	remainingKitchen: number;
	remainingTables: number;
	/** True only while both capacities remain — the only thing the picker offers. */
	available: boolean;
}

export interface CalendarDay {
	date: string;
	closed: boolean;
	slots: CalendarSlot[];
}

/** Enumerate ISO dates from `start` to `end` inclusive, in UTC so the count never drifts. */
export function eachDate(start: string, end: string): string[] {
	const days: string[] = [];
	const cur = new Date(`${start}T00:00:00Z`);
	const last = new Date(`${end}T00:00:00Z`);
	// `cur` advances by mutation (setUTCDate); the linter cannot see Date mutation
	// as a loop-variable change, so no-unmodified-loop-condition is disabled here.
	// eslint-disable-next-line no-unmodified-loop-condition
	while (cur <= last) {
		days.push(cur.toISOString().slice(0, 10));
		cur.setUTCDate(cur.getUTCDate() + 1);
	}
	return days;
}

/**
 * Human-readable availability for a date range, derived on read from the
 * schedule + committed demand. There is no calendar table; this is the only
 * projection, so the guest `/reserve` picker and the staff planner render the
 * same numbers and cannot drift.
 */
export function calendarForRange(
	start: string,
	end: string,
	cfg: ScheduleConfig,
	committed: Committed
): CalendarDay[] {
	return eachDate(start, end).map((date) => {
		if (cfg.closedDates.has(date)) return { date, closed: true, slots: [] };
		const slots = generateSlots(date, cfg).map((slot): CalendarSlot => {
			const remainingK = remainingKitchen(slot, committed, cfg);
			const remainingT = remainingTables(slot, committed, cfg);
			return {
				time: slot.time,
				remainingKitchen: remainingK,
				remainingTables: remainingT,
				available: remainingK > 0 && remainingT > 0,
			};
		});
		return { date, closed: false, slots };
	});
}
