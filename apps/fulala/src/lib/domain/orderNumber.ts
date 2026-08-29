/**
 * Daily order numbers — the human-facing "#47" the kitchen calls out and the
 * guest watches for. Pure formatting over four stored fields
 * (`dailyNumber`, `dayKey`, `source`, `channel`); the atomic per-day counter
 * that produces `dailyNumber` lives server-side (convex/orders.ts).
 *
 * One number, every view: the same order renders as `#47` (short),
 * `Q47` (sourced), `0628-047` (dated, history) or `0628·Q47` (full) — pick the
 * style per surface, never re-derive the number. "Special" orders (off-menu,
 * staff comps, events) carry their OWN per-day sequence and an `SP` marker so
 * they sit visibly outside the main ticket run.
 */

export type OrderSource = 'qr' | 'staff' | 'online';
export type OrderChannel = 'main' | 'special';
export type OrderNumberStyle = 'short' | 'sourced' | 'dated' | 'full';

export interface OrderNumberInput {
	dailyNumber: number;
	dayKey?: string; // YYYY-MM-DD in Europe/Prague
	source?: OrderSource;
	channel?: OrderChannel;
}

/** Channel prefix for QR / Staff / Online. Special orders override this. */
const SOURCE_PREFIX: Record<OrderSource, string> = { qr: 'Q', staff: 'S', online: 'O' };

/** 'YYYY-MM-DD' → 'MMDD'; '' if the key is missing or malformed. */
export function mmdd(dayKey: string | undefined): string {
	if (!dayKey) return '';
	const parts = dayKey.split('-');
	if (parts.length !== 3) return '';
	return parts[1] + parts[2];
}

/** Zero-padded sequence for the dense, sortable history styles (e.g. 047). */
function pad3(n: number): string {
	return String(n).padStart(3, '0');
}

/** The channel marker that precedes the number: 'SP' for special, else source. */
function marker({ source, channel }: OrderNumberInput): string {
	if (channel === 'special') return 'SP';
	return SOURCE_PREFIX[source ?? 'qr'];
}

/**
 * Format a daily order number for a given surface. Defaults to `full`. Date
 * styles gracefully degrade to their dateless counterpart when `dayKey` is
 * absent, so a not-yet-numbered draft still renders something sane.
 */
export function formatOrderNumber(input: OrderNumberInput, style: OrderNumberStyle = 'full'): string {
	const { dailyNumber, dayKey, channel } = input;
	const special = channel === 'special';
	const date = mmdd(dayKey);

	switch (style) {
		case 'short':
			return special ? `SP${dailyNumber}` : `#${dailyNumber}`;
		case 'sourced':
			return `${marker(input)}${dailyNumber}`;
		case 'dated':
			return date
				? `${date}-${special ? `SP${dailyNumber}` : pad3(dailyNumber)}`
				: formatOrderNumber(input, 'sourced');
		case 'full':
			return date ? `${date}·${marker(input)}${dailyNumber}` : formatOrderNumber(input, 'sourced');
	}
}
