/**
 * The Qerko rail — the Czech dine-in pay-app. This is the ONLY file that
 * knows Qerko's types; nothing past this boundary references them (add-qerko-tender
 * task 1.1). The rail is a narrow interface with two operations:
 *
 *   publishBill — push the held order's bill to Qerko so the guest can pay it in
 *                 their own app. Returns the rail reference (the idempotency key)
 *                 and the code/deep-link the guest uses to pay.
 *   verifyCallback — verify a Qerko settlement callback and report what settled.
 *
 * Two implementations behind one surface, selected by env:
 *   - QERKO_ENABLED=1 (no API key): STUB rail — deterministic, in-process, no
 *     network. The whole reserve→qerko→settle→confirm seam is testable and
 *     demoable with no merchant account. Reference is `qerko_stub_${orderId}`.
 *   - QERKO_API_KEY set: LIVE rail — PROVISION-blocked (add-qerko-tender task 3,
 *     credential O4). Not built; throws if invoked.
 *   - neither: rail is `notConfigured` — methods throw "Qerko not configured", so
 *     the callback route can refuse and the UI can hide the option.
 */

export interface QerkoBill {
	/** Qerko payment id — the idempotency key for settlement. */
	reference: string;
	/** The code/deep-link the guest opens in the Qerko app to pay. */
	code: string;
}

export interface QerkoSettlement {
	reference: string;
	settled: boolean;
	/** Minor units (haléř). Folded into the payment record, NOT the order total. */
	tip: number;
}

export interface QerkoRail {
	publishBill(args: {
		orderId: string;
		total: number; // major units (CZK); the rail converts to minor
		label: string;
	}): Promise<QerkoBill>;
	verifyCallback(request: { body: string; signature: string | null }): Promise<QerkoSettlement | null>;
}

export class QerkoNotConfiguredError extends Error {
	constructor() {
		super("Qerko is not configured");
		this.name = "QerkoNotConfiguredError";
	}
}

/** A short, human-typeable code derived deterministically from the order id. */
function stubCode(orderId: string): string {
	let h = 0;
	for (let i = 0; i < orderId.length; i++) h = (h * 31 + orderId.charCodeAt(i)) >>> 0;
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
	let code = "";
	for (let i = 0; i < 6; i++) {
		code += alphabet[h % alphabet.length];
		h = Math.floor(h / alphabet.length);
	}
	return code;
}

const stubRail = (): QerkoRail => ({
	async publishBill({ orderId }) {
		return { reference: `qerko_stub_${orderId}`, code: stubCode(orderId) };
	},
	async verifyCallback({ body }) {
		// Deterministic: a callback settles the reference it carries, with the
		// tip (if any) parsed out. No signature in stub mode.
		try {
			const data = JSON.parse(body) as { reference?: string; tip?: number };
			if (!data.reference) return null;
			return { reference: data.reference, settled: true, tip: Math.max(0, data.tip ?? 0) };
		} catch {
			return null;
		}
	},
});

const liveRail = (): QerkoRail => ({
	async publishBill() {
		throw new Error("QERKO_LIVE_RAIL_PROVISION_BLOCKED");
	},
	async verifyCallback() {
		throw new Error("QERKO_LIVE_RAIL_PROVISION_BLOCKED");
	},
});

/** Select the rail for the current environment. Pure — reads process.env only. */
export function qerkoRail(): QerkoRail {
	if (process.env.QERKO_API_KEY) return liveRail();
	if (process.env.QERKO_ENABLED === "1") return stubRail();
	return {
		async publishBill() {
			throw new QerkoNotConfiguredError();
		},
		async verifyCallback() {
			throw new QerkoNotConfiguredError();
		},
	};
}

/** Whether the UI should offer Qerko as a tender. Server-truth, not client. */
export function isQerkoConfigured(): boolean {
	return !!(process.env.QERKO_API_KEY || process.env.QERKO_ENABLED === "1");
}
