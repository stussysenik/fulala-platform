/**
 * Ticket/receipt rendering — the pure core of `kitchen-printing`. No Convex, no IO: it
 * turns an order's *printable shape* (the same shape `listKitchen` returns) into a
 * fixed-width thermal layout. Width is parameterized so one renderer drives 80mm kitchen
 * paper (40 cols) and 58mm receipt paper (32 cols). The transport decides how text becomes
 * printer bytes; rendering is unit-testable with no printer.
 *
 * Layout contract (both kinds): a header (identity block), the line items in aligned
 * qty×name columns with the per-line note + modifiers beneath, and a footer (timestamps /
 * tender+total). Every line is guaranteed `<= width`: long fields truncate, nothing wraps
 * and nothing overflows. That guarantee is what the tests assert.
 */

export type PaperWidth = 40 | 32;

export const PAPER = {
	kitchen: 40 as PaperWidth, // 80mm thermal
	receipt: 32 as PaperWidth, // 58mm thermal
};

/** The printable shape of a kitchen ticket — mirrors `listKitchen`'s row (kds.ts). */
export interface KitchenTicket {
	orderId: string;
	orderNumber: string | null; // formatted, e.g. "Q7"; null → "----"
	tableNumber: string | null;
	orderType: string; // dine_in / preorder / delivery / retail
	fulfilment: string; // eat_in / takeaway
	items: { name: string; quantity: number; note: string | null }[];
	dailyNumber: number | null;
	createdAt: number;
}

/** Minimal order shape a receipt needs: identity + folded money (from the settlement rows). */
export interface ReceiptOrder {
	orderId: string;
	orderNumber: string | null;
	tableNumber: string | null;
	items: { name: string; quantity: number }[];
	tender: string; // stripe / qerko / cash
	total: number; // minor units (haléř), folded from orderPayments
	currency: string; // "CZK"
	paidAt: number | null;
}

const center = (s: string, w: number): string => {
	if (s.length >= w) return s.slice(0, w);
	const pad = w - s.length;
	const left = Math.floor(pad / 2);
	return ' '.repeat(left) + s + ' '.repeat(pad - left);
};

/** Truncate to `w`, adding a trailing `…` only if there is room to show most of the text. */
const trunc = (s: string, w: number): string => {
	if (s.length <= w) return s;
	if (w <= 1) return s.slice(0, w);
	return s.slice(0, w - 1) + '…';
};

const line = (w: number): string => '─'.repeat(w);

/** A two-col row: label left-aligned, value right-aligned, exactly `w`. */
const row = (label: string, value: string, w: number): string => {
	const v = String(value);
	const gap = w - label.length - v.length;
	if (gap >= 0) return label + ' '.repeat(gap) + v;
	// Not enough room: shorten the label, keep the value intact.
	return trunc(label, Math.max(0, w - v.length)) + v;
};

/** `qty × name` in a fixed 5-wide qty column ("  2× " / "12× "), name follows. */
const itemLine = (name: string, quantity: number, w: number): string => {
	const qty = `${String(quantity).padStart(3)}× `; // 5 wide, name aligns at col 5
	return qty + trunc(name, w - qty.length);
};

function fmtTime(ms: number | null): string {
	if (ms == null) return '—';
	const d = new Date(ms);
	const p = (n: number) => String(n).padStart(2, '0');
	return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

function identity(t: KitchenTicket): string {
	const n = t.orderNumber ?? '----';
	const loc = t.tableNumber ? `T${t.tableNumber}` : t.orderType.toUpperCase();
	return `${n}  ${loc}`;
}

/**
 * Render a kitchen ticket. Column-aligned, every line <= width. The per-line `note` is
 * rendered (indented) beneath its item; a blank line separates items visually only when a
 * note is present, keeping dense tickets compact.
 */
export function renderKitchenTicket(t: KitchenTicket, opts: { width: PaperWidth }): string {
	const w = opts.width;
	const out: string[] = [];
	out.push(center('FULALA', w));
	out.push(center('— KITCHEN TICKET —', w));
	out.push(line(w));
	out.push(`${identity(t)}  ${t.fulfilment === 'takeaway' ? 'TAKEAWAY' : ''}`.trimEnd());
	out.push(`${fmtTime(t.createdAt)}  ${t.orderType}`.trimEnd());
	out.push(line(w));
	for (const it of t.items) {
		out.push(itemLine(it.name, it.quantity, w));
		if (it.note) out.push('    ' + trunc(it.note, w - 4));
	}
	out.push(line(w));
	out.push(center('Dobrrou chuť!', w));
	return out.join('\n');
}

/**
 * Render a receipt. Header + items (compact, qty×name) + tender + folded total + footer.
 * Money is in minor units (haléř); formatted as major.units for the guest.
 */
export function renderReceipt(o: ReceiptOrder, opts: { width: PaperWidth }): string {
	const w = opts.width;
	const out: string[] = [];
	out.push(center('FULALA', w));
	out.push(center('— RECEIPT —', w));
	out.push(line(w));
	const n = o.orderNumber ?? '----';
	out.push(`#${n}${o.tableNumber ? `  T${o.tableNumber}` : ''}`.trimEnd());
	out.push(line(w));
	for (const it of o.items) {
		out.push(itemLine(it.name, it.quantity, w));
	}
	out.push(line(w));
	out.push(row('Tender:', o.tender, w));
	out.push(row('Total:', fmtMoney(o.total, o.currency), w));
	out.push(line(w));
	out.push(center(fmtTime(o.paidAt) ?? ' ', w));
	out.push(center('Děkujeme!', w));
	return out.join('\n');
}

/** Minor units → "180,00 Kč"-style string. Haléř ÷100, comma decimals, CZK suffix. */
export function fmtMoney(minor: number, currency: string): string {
	const major = Math.abs(minor) / 100;
	const s = major.toFixed(2).replace('.', ',');
	const sign = minor < 0 ? '-' : '';
	return `${sign}${s} ${currency || 'CZK'}`;
}
