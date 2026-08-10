"use node";

import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { renderKitchenTicket, renderReceipt } from "../src/lib/domain/print/render";
import type { KitchenTicket, ReceiptOrder } from "../src/lib/domain/print/render";

// ── Printer transport — the one hardware seam ────────────────────────────────
// Printing is a side effect on a peripheral that may not exist. The seam is this
// interface; the resolved `transport` is NoopTransport unless PRINTER_URL is set,
// so an unconfigured install is *absent*, not broken — orders and the board are
// unaffected and paper is recoverable from the board's re-print affordance.

export interface PrinterTransport {
	print(text: string, opts: { jobType: "kitchen_ticket" | "receipt" }): Promise<void>;
}

/** The default: swallows jobs silently. Used whenever no printer is configured. */
export class NoopTransport implements PrinterTransport {
	async print(): Promise<void> {}
}

/**
 * A real network printer reached over TCP raw (port 9100) — the common ESC/POS
 * device. Constructing it requires PRINTER_URL (host:port); without it, it throws
 * at the resolution site so a misconfiguration fails loudly instead of silently
 * dropping paper. Writes the rendered text followed by a feed + paper-cut command.
 */
export class EscPosTransport implements PrinterTransport {
	private readonly host: string;
	private readonly port: number;
	constructor(url: string) {
		const [host, portStr] = url.split(":");
		if (!host || !portStr) throw new Error(`PRINTER_URL must be host:port, got "${url}"`);
		this.host = host;
		this.port = Number(portStr);
		if (!Number.isInteger(this.port)) throw new Error(`PRINTER_URL port invalid in "${url}"`);
	}
	async print(text: string): Promise<void> {
		const { Socket } = await import("node:net");
		const ESC = "\x1b";
		const cut = ESC + "d3" + ESC + "m"; // feed 3 lines + partial cut
		const bytes = new TextEncoder().encode(text + "\n\n\n" + cut + "\n");
		let resolve!: () => void;
		let reject!: (e: unknown) => void;
		const done = new Promise<void>((res, rej) => {
			resolve = res;
			reject = rej;
		});
		const socket = new Socket();
		socket.once("error", (err) => {
			socket.destroy();
			reject(err);
		});
		socket.connect(this.port, this.host, () => {
			socket.write(bytes, (err) => {
				socket.end();
				if (err) reject(err);
				else resolve();
			});
		});
		await done;
	}
}

let cached: PrinterTransport | null = null;
/** Resolve the transport once per cold start. No PRINTER_URL → NoopTransport. */
export function getPrinterTransport(): PrinterTransport {
	if (cached) return cached;
	const url = process.env.PRINTER_URL;
	cached = url ? new EscPosTransport(url) : new NoopTransport();
	return cached;
}

/**
 * Drain the print queue. Runs in the Node runtime (it opens a TCP socket to the
 * printer). Claims one queued job at a time, renders its snapshotted payload to
 * text, prints it, and settles the job — looping until the queue is empty or a
 * transport failure re-queues a job for the next tick. One job per claim-print-
 * resolve cycle keeps each mutation short and stops a single dead job from
 * aborting the whole run. Idempotent on an empty queue (claims nothing → 0).
 */
export const drainPrintJobs = internalAction({
	args: { limit: v.optional(v.number()) },
	handler: async (ctx, { limit = 32 }) => {
		const transport = getPrinterTransport();
		let processed = 0;
		while (processed < limit) {
			const job = await ctx.runMutation(internal.print.claimNextJob_);
			if (!job) break;
			const text =
				job.jobType === "kitchen_ticket"
					? renderKitchenTicket(job.payload as unknown as KitchenTicket, { width: 40 })
					: renderReceipt(job.payload as unknown as ReceiptOrder, { width: 32 });
			let ok = true;
			let error: string | undefined;
			try {
				await transport.print(text, { jobType: job.jobType });
			} catch (e) {
				ok = false;
				error = e instanceof Error ? e.message : String(e);
			}
			await ctx.runMutation(internal.print.resolveJob, { jobId: job._id, ok, error });
			processed++;
			if (!ok) break; // job re-queued (retry) or terminal-failed → leave the rest for next tick
		}
		return processed;
	},
});
