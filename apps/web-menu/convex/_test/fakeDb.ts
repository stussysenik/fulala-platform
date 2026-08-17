/**
 * Recording fake of the slice of Convex `ctx.db` our binding-mutation tests
 * drive. NOT a database: it has no OCC, no retry, no real concurrency. It
 * records every insert/patch/delete so a test can assert what a mutation wrote
 * (or, for failure-atomicity, what it did NOT write).
 *
 * Used by the reservation tests in convex/reservations*.test.ts. The genuine
 * concurrency case lives on a real Convex deployment (task 2.4); here we prove
 * the rules that make that race safe.
 */

export interface Row {
	_id: string;
	[key: string]: unknown;
}

/** Chainable index-builder cursor, mirroring Convex's `q.eq(...).eq(...)` API. */
export interface QIndex {
	eq: (k: string, v: unknown) => QIndex;
	gte: (k: string, v: number) => QIndex;
	lt: (k: string, v: number) => QIndex;
}

export interface InsertRecord {
	table: string;
	doc: Row;
}

/**
 * Invoke a Convex mutation's raw handler under the fake db. The `mutation()`/
 * `internalMutation()` wrappers expose the handler as `._handler`, which is an
 * implementation detail the public `RegisteredMutation` type does not name — so
 * we cast. This is the seam that lets a unit test drive the REAL handler (real
 * validation, real logic) without a running Convex backend.
 */
export async function callMutation<A, R>(
	fn: unknown,
	ctx: { db: ReturnType<typeof makeFakeDb>; runMutation?: (fn: unknown, args: unknown) => Promise<unknown> },
	args: A,
): Promise<R> {
	const handler = (fn as { _handler: (ctx: { db: ReturnType<typeof makeFakeDb> }, args: A) => Promise<R> })._handler;
	// A Convex handler may call `ctx.runMutation(internal.mod.fn, args)`. A
	// test-supplied `ctx.runMutation` takes precedence (it can resolve internal
	// fns by calling the real exported handler directly, sidestepping Convex's
	// Proxy identity problem); otherwise wire the fake db's runMutation on.
	const fullCtx = ctx.runMutation
		? ctx
		: ctx.db.runMutation
			? { ...ctx, runMutation: ctx.db.runMutation }
			: ctx;
	return handler(fullCtx as typeof ctx, args);
}

/**
 * Run a registered internal mutation by its public reference under the fake db.
 * The `internal.foo.bar` references a Convex module exposes are the SAME
 * registered mutation objects the module exports, so a test can pass the
 * exported `confirmReservation` here and the combined hold→settle test drives
 * the REAL settlement handler (real transition guard, real ledger event) without
 * a running backend. Mirrors `callMutation` but takes the function reference the
 * production code holds, so the test exercises the actual call, not a mock.
 */
export async function runInternalMutation<A, R>(
	fn: unknown,
	ctx: { db: ReturnType<typeof makeFakeDb> },
	args: A,
): Promise<R> {
	return callMutation<A, R>(fn, ctx, args);
}

export interface PatchRecord {
	id: string;
	updates: Row;
}

export interface DeleteRecord {
	id: string;
}

export function makeFakeDb(seed: {
	menuItems?: Row[];
	menuItemOverrides?: Row[];
	menuSyncLog?: Row[];
	tables?: Row[];
	slotCapacity?: Row[];
	siteSettings?: Row[];
	reservations?: Row[];
	customerOrders?: Row[];
	orderPayments?: Row[];
	orderLedger?: Row[];
	ledgerHead?: Row[];
	adminUsers?: Row[];
	adminSessions?: Row[];
	tickets?: Row[];
	ticketEvents?: Row[];
	/**
	 * Resolvers for `ctx.runMutation(internal.<module>.<fn>, args)` calls, keyed
	 * by the internal fn reference itself (object identity). Convex's internal
	 * fns are Proxies whose string-coercion throws, so a `Map` by reference is
	 * the only reliable key. Each resolver receives `(args, db)` and runs the
	 * real internal handler under the fake db. Prefer supplying `runMutation`
	 * on the ctx directly (see callMutation) — the Map path remains for the
	 * rare case a test cannot craft its own runner.
	 */
	internalMutations?: Map<unknown, (args: unknown, db: ReturnType<typeof makeFakeDb>) => Promise<unknown>>;
}) {
	const tables = new Map<string, Map<string, Row>>();
	let idc = 0;
	const nextId = (table: string) => `${table}_${idc++}`;

	const ensure = (table: string) => {
		let t = tables.get(table);
		if (!t) {
			t = new Map();
			tables.set(table, t);
		}
		return t;
	};
	for (const [key, rows] of Object.entries(seed)) {
		if (!Array.isArray(rows)) continue; // skip non-table seeds (e.g. internalMutations Map)
		const table = key;
		for (const row of rows) {
			ensure(table).set(row._id, { ...row });
		}
	}

	const inserts: InsertRecord[] = [];
	const patches: PatchRecord[] = [];
	const deletes: DeleteRecord[] = [];

	// Internal-mutation resolvers, keyed by the internal fn reference (object
	// identity — Convex's internal fns are Proxies whose string coercion throws).
	const internalMutations = seed.internalMutations ?? new Map();
	const runMutation = async (fn: unknown, args: unknown): Promise<unknown> => {
		const resolver = internalMutations.get(fn);
		if (!resolver) {
			throw new Error(
				"runMutation: no resolver for this internal fn — seed internalMutations with the internal fn as key",
			);
		}
		return resolver(args, db);
	};

	const db = {
		inserts,
		patches,
		deletes,
		runMutation,
		get: async (id: string): Promise<Row | null> => {
			for (const t of tables.values()) {
				const r = t.get(id);
				if (r) return { ...r };
			}
			return null;
		},
		insert: async (table: string, doc: Row): Promise<string> => {
			const _id = doc._id ?? nextId(table);
			const stored = { ...doc, _id };
			ensure(table).set(_id, stored);
			inserts.push({ table, doc: { ...stored } });
			return _id;
		},
		patch: async (id: string, updates: Row): Promise<void> => {
			for (const t of tables.values()) {
				const r = t.get(id);
				if (r) {
					patches.push({ id, updates: { ...updates } });
					Object.assign(r, updates);
					return;
				}
			}
		},
		delete: async (id: string): Promise<void> => {
			for (const t of tables.values()) {
				if (t.has(id)) {
					deletes.push({ id });
					t.delete(id);
					return;
				}
			}
		},
		query: (table: string) => {
			const t = tables.get(table) ?? new Map<string, Row>();
			const all = () => {
				const out: Row[] = [];
				for (const r of t.values()) out.push({ ...r });
				return out;
			};
			const chain = {
				_withFilters: [] as ((r: Row) => boolean)[],
				_orderDir: null as "asc" | "desc" | null,
				/** Apply the requested index order (by `createdAt`, the index's natural key). */
				_applyOrder(rows: Row[]) {
					if (!chain._orderDir) return rows;
					const sorted = rows.toSorted(
						(a, b) => ((a.createdAt as number) ?? 0) - ((b.createdAt as number) ?? 0),
					);
					return chain._orderDir === "desc" ? sorted.toReversed() : sorted;
				},
				withIndex(
					_name: string,
					builder: (q: QIndex) => void,
				) {
					const acc = chain._withFilters;
					const QIndex = {
						eq: (k: string, v: unknown) => {
							acc.push((r) => r[k] === v);
							return QIndex;
						},
						gte: (k: string, v: number) => {
							acc.push((r) => (r[k] as number) >= v);
							return QIndex;
						},
						lt: (k: string, v: number) => {
							acc.push((r) => (r[k] as number) < v);
							return QIndex;
						},
					};
					builder(QIndex);
					return chain;
				},
				order(dir: "asc" | "desc") {
					chain._orderDir = dir;
					return chain;
				},
				filter(
					builder: (q: {
						or: (...fs: ((r: Row) => boolean)[]) => unknown;
						eq: (field: { _k: string }, v: unknown) => unknown;
						field: (k: string) => { _k: string };
					}) => void,
				) {
					builder({
						or: (...fs) => chain._withFilters.push((r) => fs.some((f) => f(r))),
						eq: (f, v) => chain._withFilters.push((r) => r[f._k] === v),
						field: (k) => ({ _k: k }),
					});
					return chain;
				},
				_matches(r: Row) {
					return chain._withFilters.every((f) => f(r));
				},
				async unique() {
					return chain._applyOrder(all().filter(chain._matches))[0] ?? null;
				},
				async first() {
					return chain._applyOrder(all().filter(chain._matches))[0] ?? null;
				},
				async collect() {
					return chain._applyOrder(all().filter(chain._matches));
				},
				async take(n: number) {
					return chain._applyOrder(all().filter(chain._matches)).slice(0, n);
				},
			};
			return chain;
		},
	};

	return db;
}
