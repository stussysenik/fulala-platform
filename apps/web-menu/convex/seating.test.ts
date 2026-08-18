import { describe, it, expect, beforeEach } from "vitest";
import { openSessionFromScan, closeSession, listOpenSessions } from "./seating";
import { makeFakeDb, callMutation, type Row } from "./_test/fakeDb";

/**
 * QR scan → table-session seam (the guest's front door). A scan of an active
 * code opens (or resumes) the table-scoped session that every order binds to.
 * Drives the REAL handlers under a recording fake db — real token validation,
 * real idempotent resume, real scan-count tracking, real table-status flip — so
 * the inbound scan path is proven against the production handlers.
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

function qrCode(overrides: Partial<Row> = {}): Row {
	return {
		_id: "qr_1",
		token: "abcd1234abcd1234abcd1234__", // 22 chars base64url
		tableId: "table_1",
		label: "7",
		version: 1,
		isActive: true,
		scansCount: 0,
		createdAt: 0,
		...overrides,
	};
}

describe("QR scan → table session", () => {
	let db: ReturnType<typeof makeFakeDb>;
	let ctx: { db: ReturnType<typeof makeFakeDb> };

	beforeEach(() => {
		db = makeFakeDb({
			adminUsers: [MANAGER],
			adminSessions: [session(MANAGER._id, "mgr")],
			tables: [table()],
			qrCodes: [qrCode()],
		});
		ctx = { db };
	});

	it("opens a new session for a valid, active token and marks the table occupied", async () => {
		const result = await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });

		expect(result).toMatchObject({
			valid: true,
			tableId: "table_1",
			label: "7",
			seq: 1,
			resumed: false,
		});

		// Table flips from available → occupied.
		const t = await db.get("table_1");
		expect(t?.status).toBe("occupied");

		// Scan tracked on the code.
		const code = await db.get("qr_1");
		expect(code?.scansCount).toBe(1);
		expect(code?.lastScannedAt).toBeTypeOf("number");

		// Exactly one open session exists.
		const sessions = db.inserts.filter((i) => i.table === "tableSessions");
		expect(sessions).toHaveLength(1);
		expect(sessions[0].doc).toMatchObject({
			tableId: "table_1",
			status: "open",
			openedViaToken: "abcd1234abcd1234abcd1234__",
		});
	});

	it("is idempotent — re-scanning the same active code resumes the open session", async () => {
		const first = await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });
		const second = await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });

		// Same session id, flagged as resumed.
		expect(second).toMatchObject({ valid: true, resumed: true });
		expect((second as { sessionId: string }).sessionId).toBe(
			(first as { sessionId: string }).sessionId,
		);

		// Only ONE session was ever written — no duplicate.
		const sessions = db.inserts.filter((i) => i.table === "tableSessions");
		expect(sessions).toHaveLength(1);

		// But the scan count tracks every scan (two).
		const code = await db.get("qr_1");
		expect(code?.scansCount).toBe(2);
	});

	it("rejects an unknown token", async () => {
		const result = await callMutation(openSessionFromScan, ctx, { token: "unknown_unknown_unknown_unk" });
		expect(result).toEqual({ valid: false, reason: "This code is not currently valid." });

		// No session written, table untouched.
		expect(db.inserts.filter((i) => i.table === "tableSessions")).toHaveLength(0);
		const t = await db.get("table_1");
		expect(t?.status).toBe("available");
	});

	it("rejects a rotated (inactive) token", async () => {
		const code = await db.get("qr_1");
		await db.patch("qr_1", { isActive: false, rotatedAt: Date.now() });

		const result = await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });
		expect(result).toEqual({ valid: false, reason: "This code is not currently valid." });
		expect(db.inserts.filter((i) => i.table === "tableSessions")).toHaveLength(0);
	});

	it("rejects a code bound to an inactive table", async () => {
		await db.patch("table_1", { isActive: false });

		const result = await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });
		expect(result).toEqual({ valid: false, reason: "This table is not available." });
	});

	it("assigns a daily seating sequence per table (Nth party today)", async () => {
		const first = await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });
		const firstSessionId = (first as { sessionId: string }).sessionId;
		// Close the first session, then scan again → second party of the day.
		await callMutation(closeSession, ctx, { token: "mgr", sessionId: firstSessionId });
		const second = await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });

		expect((first as { seq: number }).seq).toBe(1);
		expect((second as { seq: number }).seq).toBe(2);

		// The first session is closed; the second is a fresh open session.
		const closedCheck = await db.get(firstSessionId);
		expect(closedCheck?.status).toBe("closed");
		const sessions = db.inserts.filter((i) => i.table === "tableSessions");
		expect(sessions).toHaveLength(2);
	});

	it("closeSession (staff) closes the session and frees the table", async () => {
		const opened = await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });
		const sessionId = (opened as { sessionId: string }).sessionId;

		await callMutation(closeSession, ctx, {
			token: "mgr",
			sessionId: sessionId as unknown as Row & { _id: string },
			partySize: 3,
		} as never);

		const s = await db.get(sessionId);
		expect(s?.status).toBe("closed");
		expect(s?.partySize).toBe(3);
		expect(s?.closedAt).toBeTypeOf("number");

		const t = await db.get("table_1");
		expect(t?.status).toBe("available");
	});

	it("listOpenSessions returns only open sessions", async () => {
		await callMutation(openSessionFromScan, ctx, { token: "abcd1234abcd1234abcd1234__" });
		const open = await listOpenSessions._handler({ db }, {});
		expect(open).toHaveLength(1);
		expect(open[0].status).toBe("open");
	});
});
