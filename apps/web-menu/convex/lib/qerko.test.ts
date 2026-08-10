import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { qerkoRail, isQerkoConfigured, QerkoNotConfiguredError } from "./qerko";

/**
 * The Qerko rail, unit-tested against the STUB (QERKO_ENABLED=1, no API key) —
 * the only mode that runs without a merchant account. The live rail is
 * PROVISION-blocked (add-qerko-tender task 3 / credential O4); these tests prove
 * the interface contract the live implementation must satisfy.
 */
describe("qerko rail (stub)", () => {
	const ORDER = "order_abc" as const;

	beforeEach(() => {
		process.env.QERKO_ENABLED = "1";
		delete process.env.QERKO_API_KEY;
	});
	afterEach(() => {
		delete process.env.QERKO_ENABLED;
		delete process.env.QERKO_API_KEY;
	});

	it("reports configured when the stub flag is set", () => {
		expect(isQerkoConfigured()).toBe(true);
	});

	it("publishes a bill with a deterministic reference + short code", async () => {
		const rail = qerkoRail();
		const bill = await rail.publishBill({ orderId: ORDER, total: 180, label: "Fulala" });
		expect(bill.reference).toBe(`qerko_stub_${ORDER}`);
		expect(bill.code).toHaveLength(6);
		expect(bill.code).toMatch(/^[A-Z0-9]{6}$/);
	});

	it("verifyCallback settles the reference it carries, parsing the tip", async () => {
		const rail = qerkoRail();
		const s = await rail.verifyCallback({
			body: JSON.stringify({ reference: `qerko_stub_${ORDER}`, tip: 20_00 }),
			signature: null,
		});
		expect(s).toEqual({ reference: `qerko_stub_${ORDER}`, settled: true, tip: 20_00 });
	});

	it("verifyCallback is idempotent-shaped: a reference with no tip settles with tip 0", async () => {
		const s = await qerkoRail().verifyCallback({
			body: JSON.stringify({ reference: `qerko_stub_${ORDER}` }),
			signature: null,
		});
		expect(s?.tip).toBe(0);
		expect(s?.settled).toBe(true);
	});

	it("verifyCallback rejects an unknown/malformed body", async () => {
		const s = await qerkoRail().verifyCallback({ body: "not json", signature: null });
		expect(s).toBeNull();
	});
});

describe("qerko rail (not configured)", () => {
	beforeEach(() => {
		delete process.env.QERKO_ENABLED;
		delete process.env.QERKO_API_KEY;
	});

	it("reports not configured and throws on use", async () => {
		expect(isQerkoConfigured()).toBe(false);
		await expect(qerkoRail().publishBill({ orderId: "x", total: 1, label: "y" })).rejects.toThrow(
			QerkoNotConfiguredError
		);
	});
});
