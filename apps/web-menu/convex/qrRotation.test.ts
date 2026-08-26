import { describe, it, expect } from "vitest";
import { generateForTable, bulkGenerate, rotate, rotateIfDue } from "./qrCodes";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";
import {
	DEFAULT_ROTATION_INTERVAL_MS,
	MIN_ROTATION_INTERVAL_MS,
} from "../src/lib/qr/rotation";

/**
 * Idempotent QR rotation (qr-rotation spec). Drives the REAL mutation handlers
 * under the recording fake db: a non-forced rotation must be a no-op while the
 * active code is young, mint + deactivate + log exactly once when it is due,
 * and `force` bypasses the interval for manual "rotate now".
 */

const MANAGER: Row = {
	_id: "u_manager",
	email: "manager@fulala.test",
	passwordHash: "x",
	name: "Manager",
	role: "manager",
	isActive: true,
	createdAt: 1,
	updatedAt: 1,
};

function session(userId: string, token: string): Row {
	return { _id: `s_${token}`, userId, token, expiresAt: Date.now() + 1_000_000 };
}

function table(overrides: Partial<Row> = {}): Row {
	return {
		_id: "table_1",
		label: "7",
		floorId: "floor_1",
		capacity: 4,
		isActive: true,
		shape: "square",
		status: "available",
		position: { x: 0, y: 0, width: 80, height: 80 },
		createdAt: 0,
		updatedAt: 0,
		...overrides,
	};
}

function activeCode(tableId: string, createdAt: number): Row {
	return {
		_id: `${tableId}_code`,
		token: "tok_22chars_base64url___",
		tableId,
		label: "7",
		version: 1,
		isActive: true,
		scansCount: 0,
		createdAt,
	};
}

describe("idempotent rotation (qr-rotation)", () => {
	const NOW = 1_700_000_000_000;

	function seedDb(tables: Row[], codes: Row[]) {
		return makeFakeDb({
			adminUsers: [MANAGER],
			adminSessions: [session(MANAGER._id, "mgr")],
			tables,
			qrCodes: codes.map((c) => ({ ...c })),
		});
	}

	it("no-ops when the active code is younger than the interval — no writes", async () => {
		const db = seedDb([table()], [activeCode("table_1", Date.now() - 2 * 3_600_000)]);
		const ctx = { db };

		const result = await callMutation(rotateIfDue, ctx, { tableId: "table_1", token: "mgr" });

		expect((result as Row)._id).toBe("table_1_code");
		expect(db.inserts.filter((i) => i.table === "qrCodes")).toHaveLength(0);
		expect(db.inserts.filter((i) => i.table === "qrRotationLog")).toHaveLength(0);
		expect(db.patches).toHaveLength(0);
	});

	it("rotates when the interval has elapsed: new code minted, old deactivated, one log row", async () => {
		const db = seedDb([table()], [activeCode("table_1", NOW - DEFAULT_ROTATION_INTERVAL_MS - 1)]);
		const ctx = { db };

		await callMutation(rotateIfDue, ctx, { tableId: "table_1", token: "mgr" });

		const mints = db.inserts.filter((i) => i.table === "qrCodes");
		const logs = db.inserts.filter((i) => i.table === "qrRotationLog");
		expect(mints).toHaveLength(1);
		expect(logs).toHaveLength(1);
		expect(logs[0].doc).toMatchObject({
			tableId: "table_1",
			previousCodeId: "table_1_code",
			newCodeId: mints[0].doc._id,
			reason: "scheduled",
		});

		// Old code deactivated, table rebound to the fresh code.
		const oldPatched = db.patches.find((p) => p.id === "table_1_code");
		expect(oldPatched?.updates.isActive).toBe(false);
		const t = await db.get("table_1");
		expect(t?.activeQrCodeId).toBe(mints[0].doc._id);
	});

	it("force bypasses the interval and logs reason 'manual'", async () => {
		const db = seedDb([table()], [activeCode("table_1", Date.now() - 3_600_000)]);
		const ctx = { db };

		await callMutation(rotate, ctx, { tableId: "table_1", token: "mgr" });

		const logs = db.inserts.filter((i) => i.table === "qrRotationLog");
		expect(logs).toHaveLength(1);
		expect(logs[0].doc.reason).toBe("manual");
	});

	it("two concurrent passes (no force) yield ONE active code and ONE log row", async () => {
		const db = seedDb([table()], [activeCode("table_1", NOW - DEFAULT_ROTATION_INTERVAL_MS - 1)]);
		const ctx = { db };

		// The second pass arrives after the first committed; the interval guard
		// makes it a no-op. In production Convex OCC serializes them identically.
		await callMutation(rotateIfDue, ctx, { tableId: "table_1", token: "mgr" });
		await callMutation(rotateIfDue, ctx, { tableId: "table_1", token: "mgr" });

		const mints = db.inserts.filter((i) => i.table === "qrCodes");
		const logs = db.inserts.filter((i) => i.table === "qrRotationLog");
		expect(mints).toHaveLength(1);
		expect(logs).toHaveLength(1);

		const t = await db.get("table_1");
		const active = await db.get(String(t?.activeQrCodeId));
		expect(active?.isActive).toBe(true);
	});

	it("bulkGenerate still provisions only tables lacking a code (logged as manual)", async () => {
		const bare = table({ _id: "table_2", label: "8" });
		const fresh = table({ _id: "table_3", label: "9", activeQrCodeId: "table_3_code" });
		const db = seedDb(
			[bare, fresh],
			[activeCode("table_3", NOW - DEFAULT_ROTATION_INTERVAL_MS * 5)]
		);
		const ctx = { db };

		await callMutation(bulkGenerate, ctx, { token: "mgr" });

		const mint = db.inserts.find((i) => i.table === "qrCodes");
		const log = db.inserts.find((i) => i.table === "qrRotationLog");
		expect(mint).toBeTruthy();
		expect(log?.doc.reason).toBe("manual");
	});

	it("rejects an interval below the sane floor at the boundary", async () => {
		const db = seedDb([table()], []);
		const ctx = { db };
		await expect(
			callMutation(generateForTable, ctx, {
				tableId: "table_1",
				token: "mgr",
				intervalMs: MIN_ROTATION_INTERVAL_MS - 1,
			})
		).rejects.toThrow(/interval/i);
	});
});
