import { describe, it, expect, beforeEach } from "vitest";
import {
	generateForTable,
	bulkGenerate,
	rotate,
	deactivate,
	reactivate,
	listActive,
	listAll,
	resolveToken,
} from "./qrCodes";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";

/**
 * QR provisioning lifecycle (qr-provisioning spec). Drives the REAL mutation +
 * query handlers under a recording fake db — real role gates (seeded session),
 * real crypto-token minting, real deactivate-on-rotate, real resolve rules — so
 * the provisioning rules are proven against the production handlers.
 *
 * The QR is the guest's front door: a manager mints a code, it renders on the
 * /admin/seating surface, the guest scans it and lands on a valid table. These
 * tests prove the mint → rotate → deactivate → resolve seam server-side; the
 * SVG rendering itself is the standard `qrcode` lib (toString → svg).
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

describe("QR provisioning lifecycle", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: ReturnType<typeof makeFakeDb> };

	beforeEach(() => {
		db = makeFakeDb({
			adminUsers: [MANAGER],
			adminSessions: [session(MANAGER._id, "mgr")],
			tables: [table()],
		});
		ctx = { db };
	});

	it("generateForTable mints a crypto token, binds it active to the table", async () => {
		const code = await callMutation(
			generateForTable,
			ctx,
			{ tableId: "table_1", token: "mgr" },
		);
		expect(code).toMatchObject({ tableId: "table_1", isActive: true, version: 1 });

		// The token is a 128-bit CSPRNG bearer — 22 base64url chars, URL-safe.
		expect((code as { token: string }).token).toMatch(/^[A-Za-z0-9_-]{22}$/);

		// The table now points at the fresh code as its active one.
		const t = await db.get("table_1");
		expect(t?.activeQrCodeId).toBe((code as { _id: string })._id);
	});

	it("generateForTable deactivates any prior active code for the table (implicit rotate)", async () => {
		const first = await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });

		// The first code is now inactive; exactly one code is active.
		const inactive = await db.get((first as { _id: string })._id);
		expect(inactive?.isActive).toBe(false);
		expect(inactive?.rotatedAt).toBeTypeOf("number");

		// Read LIVE state (inserts are insert-time snapshots; patches apply to live rows).
		const allCodes = await db.query("qrCodes").collect();
		expect(allCodes).toHaveLength(2);
		expect(allCodes.filter((c) => c.isActive)).toHaveLength(1);
	});

	it("bulkGenerate provisions one active code per active table lacking one", async () => {
		db = makeFakeDb({
			adminUsers: [MANAGER],
			adminSessions: [session(MANAGER._id, "mgr")],
			tables: [table(), table({ _id: "table_2", label: "8" })],
		});
		ctx = { db };

		const result = await callMutation(bulkGenerate, ctx, { token: "mgr" });
		expect(result).toEqual({ created: 2, scanned: 2 });

		const codes = db.inserts.filter((i) => i.table === "qrCodes");
		expect(codes).toHaveLength(2);
		expect(codes.every((c) => (c.doc as { isActive: boolean }).isActive)).toBe(true);

		// Each table points at its own code.
		const t1 = await db.get("table_1");
		const t2 = await db.get("table_2");
		expect(t1?.activeQrCodeId).toBeTruthy();
		expect(t2?.activeQrCodeId).toBeTruthy();
		expect(t1?.activeQrCodeId).not.toBe(t2?.activeQrCodeId);
	});

	it("bulkGenerate is a no-op for tables that already have an active code", async () => {
		// Pre-provision one table.
		await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		const before = db.inserts.filter((i) => i.table === "qrCodes").length;

		const result = await callMutation(bulkGenerate, ctx, { token: "mgr" });
		expect(result).toEqual({ created: 0, scanned: 1 });
		expect(db.inserts.filter((i) => i.table === "qrCodes").length).toBe(before);
	});

	it("rotate bumps the version and invalidates the old code", async () => {
		await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		const rotated = await callMutation(rotate, ctx, { tableId: "table_1", token: "mgr" });

		expect(rotated).toMatchObject({ version: 2, isActive: true });
		// A fresh token each rotation — the old one is unguessable and now dead.
		expect((rotated as { token: string }).token).toMatch(/^[A-Za-z0-9_-]{22}$/);
	});

	it("deactivate flips a code inactive and clears the table binding", async () => {
		const code = await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		await callMutation(deactivate, ctx, { qrCodeId: (code as { _id: string })._id, token: "mgr" });

		const dead = await db.get((code as { _id: string })._id);
		expect(dead?.isActive).toBe(false);
		expect(dead?.rotatedAt).toBeTypeOf("number");

		const t = await db.get("table_1");
		expect(t?.activeQrCodeId).toBeUndefined();
	});

	it("reactivate flips a code back active and deactivates any rival", async () => {
		const first = await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		// first is inactive, second is active. Reactivate first.
		await callMutation(reactivate, ctx, { qrCodeId: (first as { _id: string })._id, token: "mgr" });

		const revived = await db.get((first as { _id: string })._id);
		expect(revived?.isActive).toBe(true);

		// The code that was active is now inactive — exactly one active (the revived).
		const codes = await db.query("qrCodes").collect();
		expect(codes.filter((c) => c.isActive)).toHaveLength(1);
	});

	it("resolveToken returns the table for a valid, active token", async () => {
		const code = await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		const token = (code as { token: string }).token;

		const result = await resolveToken._handler({ db }, { token });
		expect(result).toEqual({
			valid: true,
			tableId: "table_1",
			label: "7",
			capacity: 4,
		});
	});

	it("resolveToken rejects an unknown token", async () => {
		const result = await resolveToken._handler({ db }, { token: "deadbeef_deadbeef_deadbeef_" });
		expect(result).toEqual({ valid: false });
	});

	it("resolveToken rejects a deactivated (rotated) token", async () => {
		const code = await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		const token = (code as { token: string }).token;
		await callMutation(rotate, ctx, { tableId: "table_1", token: "mgr" });

		const result = await resolveToken._handler({ db }, { token });
		expect(result).toEqual({ valid: false });
	});

	it("resolveToken rejects a code bound to an inactive table", async () => {
		db = makeFakeDb({
			adminUsers: [MANAGER],
			adminSessions: [session(MANAGER._id, "mgr")],
			tables: [table({ isActive: false })],
		});
		ctx = { db };
		const code = await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		const token = (code as { token: string }).token;

		const result = await resolveToken._handler({ db }, { token });
		expect(result).toEqual({ valid: false });
	});

	it("listActive returns only active codes, sorted by label", async () => {
		db = makeFakeDb({
			adminUsers: [MANAGER],
			adminSessions: [session(MANAGER._id, "mgr")],
			tables: [table({ _id: "table_1", label: "Z1" }), table({ _id: "table_2", label: "A1" })],
		});
		ctx = { db };
		await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		await callMutation(generateForTable, ctx, { tableId: "table_2", token: "mgr" });

		const active = await listActive._handler({ db }, {});
		expect(active).toHaveLength(2);
		expect(active[0].label).toBe("A1");
		expect(active[1].label).toBe("Z1");
	});

	it("listAll returns every code active + inactive", async () => {
		const first = await callMutation(generateForTable, ctx, { tableId: "table_1", token: "mgr" });
		await callMutation(rotate, ctx, { tableId: "table_1", token: "mgr" });
		await callMutation(deactivate, ctx, { qrCodeId: (first as { _id: string })._id, token: "mgr" });

		const all = await listAll._handler({ db }, {});
		expect(all).toHaveLength(2);
	});
});
