/**
 * Serving-trends aggregation — the functional core behind the admin analytics
 * dashboard. Pure TS over a list of "order journeys" (each order's stage
 * timestamps + line items), so the same logic runs in the Convex query that
 * assembles the data and in unit tests, with no database.
 *
 * Durations are stage deltas (timezone-independent): prep = submitted→ready,
 * handoff = ready→served. Hour bucketing needs a calendar hour, so the caller
 * precomputes `submittedHour` (0–23, Europe/Prague) — the same way order
 * numbers get a Prague `dayKey`.
 */

export interface OrderJourney {
	orderId: string;
	orderNumber: string; // formatted human number, e.g. "Q47"
	items: { name: string; quantity: number }[];
	total: number;
	submittedAt: number | null;
	submittedHour: number | null; // 0–23 in Europe/Prague, precomputed by caller
	readyAt: number | null;
	servedAt: number | null;
}

export interface DurationStat {
	count: number; // orders that had this duration measurable
	avgMs: number | null;
	p90Ms: number | null;
}

export interface TrendsSummary {
	orderCount: number;
	totalRevenue: number;
	byHour: { hour: number; count: number }[]; // only hours with orders, ascending
	peakHour: number | null;
	topItems: { name: string; quantity: number }[]; // up to 5, qty desc
	prep: DurationStat; // submitted → ready
	handoff: DurationStat; // ready → served
	slowest: { orderNumber: string; prepMs: number }[]; // up to 3, longest prep first
}

const TOP_ITEMS = 5;
const SLOWEST = 3;

/** Nearest-rank percentile over a list of millisecond values (unsorted ok). */
export function percentileMs(values: number[], p: number): number | null {
	if (values.length === 0) return null;
	const sorted = [...values].sort((a, b) => a - b);
	const rank = Math.ceil((p / 100) * sorted.length);
	return sorted[Math.min(rank, sorted.length) - 1];
}

function durationStat(values: number[]): DurationStat {
	if (values.length === 0) return { count: 0, avgMs: null, p90Ms: null };
	const sum = values.reduce((a, b) => a + b, 0);
	return {
		count: values.length,
		avgMs: sum / values.length,
		p90Ms: percentileMs(values, 90),
	};
}

/** Aggregate a set of order journeys into the dashboard summary. */
export function computeTrends(journeys: OrderJourney[]): TrendsSummary {
	const prepValues: number[] = [];
	const handoffValues: number[] = [];
	const prepByOrder: { orderNumber: string; prepMs: number }[] = [];
	const hourCounts = new Map<number, number>();
	const itemQty = new Map<string, number>();
	let totalRevenue = 0;

	for (const j of journeys) {
		totalRevenue += j.total;

		if (j.submittedAt !== null && j.readyAt !== null) {
			const prepMs = j.readyAt - j.submittedAt;
			prepValues.push(prepMs);
			prepByOrder.push({ orderNumber: j.orderNumber, prepMs });
		}
		if (j.readyAt !== null && j.servedAt !== null) {
			handoffValues.push(j.servedAt - j.readyAt);
		}
		if (j.submittedHour !== null) {
			hourCounts.set(j.submittedHour, (hourCounts.get(j.submittedHour) ?? 0) + 1);
		}
		for (const it of j.items) {
			itemQty.set(it.name, (itemQty.get(it.name) ?? 0) + it.quantity);
		}
	}

	const byHour = [...hourCounts.entries()]
		.map(([hour, count]) => ({ hour, count }))
		.sort((a, b) => a.hour - b.hour);

	// Peak = the busiest hour; ties resolve to the earlier hour.
	let peakHour: number | null = null;
	let peakCount = 0;
	for (const { hour, count } of byHour) {
		if (count > peakCount) {
			peakCount = count;
			peakHour = hour;
		}
	}

	const topItems = [...itemQty.entries()]
		.map(([name, quantity]) => ({ name, quantity }))
		.sort((a, b) => b.quantity - a.quantity)
		.slice(0, TOP_ITEMS);

	const slowest = prepByOrder.sort((a, b) => b.prepMs - a.prepMs).slice(0, SLOWEST);

	return {
		orderCount: journeys.length,
		totalRevenue,
		byHour,
		peakHour,
		topItems,
		prep: durationStat(prepValues),
		handoff: durationStat(handoffValues),
		slowest,
	};
}
