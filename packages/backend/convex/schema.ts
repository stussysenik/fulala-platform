import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

/**
 * Canonical unified schema — the single source of truth that supersedes both
 * legacy backends (site `orders` + menu `customerOrders`). Design references:
 *
 * - Money is integer minor units (haléř). The `@fulala/domain` `Cents` brand
 *   guards this at the TS boundary; Convex stores a plain `v.number()` that is
 *   always an integer haléř amount. NEVER store whole crowns here.
 * - One `orders` row + a dedicated `orderItems` table (spec: line items snapshot
 *   name / unit price / options / effective VAT so history survives menu edits).
 * - Order status mirrors the `@fulala/domain` order machine exactly.
 * - Images: every blob has a `media` row; clients resolve signed URLs on read.
 */

// Mirrors @fulala/domain OrderStatus (orderMachine.ts) 1:1.
const orderStatus = v.union(
	v.literal('draft'),
	v.literal('submitted'),
	v.literal('confirmed'),
	v.literal('preparing'),
	v.literal('ready'),
	v.literal('served'),
	v.literal('completed'),
	v.literal('cancelled')
);

const orderSource = v.union(v.literal('qr'), v.literal('online'), v.literal('staff'));
const fulfillment = v.union(v.literal('dine-in'), v.literal('takeout'));
const settlementKind = v.union(v.literal('paid'), v.literal('pay-at-counter'));

const paymentStatus = v.union(
	v.literal('requires_payment'),
	v.literal('processing'),
	v.literal('captured'),
	v.literal('failed'),
	v.literal('refunded'),
	v.literal('voided')
);

const tableStatus = v.union(
	v.literal('available'),
	v.literal('occupied'),
	v.literal('reserved'),
	v.literal('cleaning')
);
const tableShape = v.union(v.literal('round'), v.literal('square'), v.literal('rectangle'));
const sessionStatus = v.union(v.literal('active'), v.literal('closed'));
const qrType = v.union(v.literal('table_order'), v.literal('menu_view'), v.literal('reservation'));
const adminRole = v.union(v.literal('owner'), v.literal('manager'), v.literal('staff'));
const reservationStatus = v.union(
	v.literal('pending'),
	v.literal('confirmed'),
	v.literal('seated'),
	v.literal('completed'),
	v.literal('cancelled'),
	v.literal('no_show')
);

// Authoritative per-item option config (matches @fulala/domain OptionGroupConfig).
const optionGroup = v.object({
	key: v.string(),
	label: v.optional(v.string()),
	values: v.array(v.string()),
	required: v.boolean(),
	multi: v.optional(v.boolean()),
});

export default defineSchema({
	// ── Config & media ──────────────────────────────────────────────────────
	/** Single key/value config store. `vat-config` lives here (default 12% incl). */
	settings: defineTable({
		key: v.string(),
		value: v.any(),
		updatedAt: v.number(),
	}).index('by_key', ['key']),

	/** Canonical image registry — one row per stored blob; URLs resolved on read. */
	media: defineTable({
		storageId: v.id('_storage'),
		filename: v.string(),
		contentType: v.string(),
		alt: v.optional(v.string()),
		uploadedAt: v.number(),
	}).index('by_upload', ['uploadedAt']),

	// ── Menu ────────────────────────────────────────────────────────────────
	categories: defineTable({
		name: v.string(),
		displayName: v.string(),
		displayNameLocal: v.optional(v.string()),
		subtitle: v.optional(v.string()),
		sortOrder: v.number(),
		isActive: v.boolean(),
	}).index('by_sort', ['sortOrder']),

	menuItems: defineTable({
		name: v.string(),
		nameLocal: v.optional(v.string()),
		nameChinese: v.optional(v.string()),
		description: v.optional(v.string()),
		/** Base unit price in haléř (Cents). */
		price: v.number(),
		categoryId: v.id('categories'),
		isAvailable: v.boolean(),
		sortOrder: v.number(),
		/** Canonical image lives in `media`; legacy direct storage id kept optional. */
		mediaId: v.optional(v.id('media')),
		/** Legacy/static image path (e.g. `/images/menu/x.webp`) served from the
		 *  web-menu `static/` dir. Used when there is no `mediaId`. Carried over
		 *  from the prod (cheery-setter-27) data shape during centralization. */
		imageUrl: v.optional(v.string()),
		itemCode: v.optional(v.string()),
		allergenNumbers: v.optional(v.array(v.number())),
		dietaryTags: v.optional(v.array(v.string())),
		/** Multi-tier pricing (e.g. dumplings 4/6/12 ks); prices in haléř. */
		priceTiers: v.optional(
			v.array(v.object({ quantity: v.string(), price: v.number() }))
		),
		optionGroups: v.optional(v.array(optionGroup)),
		/** Optional per-item VAT override (fraction, e.g. 0.21); else the global rate. */
		vatRate: v.optional(v.number()),
	})
		.index('by_category', ['categoryId', 'sortOrder'])
		.index('by_available', ['isAvailable']),

	/**
	 * Append-only provenance log for every menu item. One row per change, so the
	 * full edit history of text / price / image / availability is replayable and
	 * any past version can be inspected or restored. NEVER updated or deleted —
	 * a "restore" is itself a new revision, keeping the chain tamper-evident.
	 *
	 * `snapshot` holds the COMPLETE item state AFTER the change (so each revision
	 * is independently renderable — true time-travel). `changedFields` lists the
	 * keys that differ from the prior revision, for a cheap field-level diff.
	 */
	menuItemRevisions: defineTable({
		menuItemId: v.id('menuItems'),
		/** Monotonic per item: 1, 2, 3 … */
		revision: v.number(),
		changeType: v.union(
			v.literal('created'),
			v.literal('updated'),
			v.literal('deleted'),
			v.literal('restored')
		),
		/** Full item state after this change (minus system fields). */
		snapshot: v.any(),
		/** Field keys that changed vs the previous revision. */
		changedFields: v.optional(v.array(v.string())),
		/** When changeType === 'restored', the revision number it was restored from. */
		restoredFrom: v.optional(v.number()),
		/** Who made the change (auth comes later; 'admin' for now). */
		editor: v.optional(v.string()),
		note: v.optional(v.string()),
		createdAt: v.number(),
	})
		.index('by_item', ['menuItemId', 'revision'])
		.index('by_created', ['createdAt']),

	// ── Floor plan, tables, sessions ─────────────────────────────────────────
	floorPlans: defineTable({
		name: v.string(),
		width: v.number(),
		height: v.number(),
		backgroundMediaId: v.optional(v.id('media')),
		isActive: v.boolean(),
		createdAt: v.number(),
		updatedAt: v.number(),
	}).index('by_active', ['isActive']),

	tables: defineTable({
		name: v.string(),
		/** Stable short code embedded in the QR payload, e.g. 'T-01'. */
		code: v.string(),
		capacity: v.number(),
		shape: tableShape,
		status: tableStatus,
		position: v.object({
			x: v.number(),
			y: v.number(),
			width: v.number(),
			height: v.number(),
			rotation: v.optional(v.number()),
		}),
		floorId: v.optional(v.id('floorPlans')),
		isActive: v.boolean(),
		accentColor: v.optional(v.union(v.string(), v.null())),
	})
		.index('by_code', ['code'])
		.index('by_floor', ['floorId', 'name'])
		.index('by_status', ['status'])
		.index('by_active', ['isActive']),

	/** A table-scoped dining session (scan → active → closed). Mirrors the
	 *  @fulala/domain tableSessionMachine; one active session per table. */
	tableSessions: defineTable({
		tableId: v.id('tables'),
		status: sessionStatus,
		openedAt: v.number(),
		closedAt: v.optional(v.number()),
		/** Idempotency: scans during an active session do NOT increment (F5 fix). */
		sessionVersion: v.number(),
	})
		.index('by_table_status', ['tableId', 'status'])
		.index('by_status', ['status']),

	qrCodes: defineTable({
		type: qrType,
		tableId: v.optional(v.id('tables')),
		code: v.string(),
		isActive: v.boolean(),
		scansCount: v.number(),
		lastScannedAt: v.optional(v.number()),
		createdAt: v.number(),
		/** Bumped on rotation; old codes refuse ordering once inactive. */
		rotatedAt: v.optional(v.number()),
	})
		.index('by_code', ['code'])
		.index('by_table', ['tableId'])
		.index('by_type', ['type', 'isActive']),

	// ── Orders ───────────────────────────────────────────────────────────────
	orders: defineTable({
		/** Human-readable, resets per Prague day: dayKey + dailySeq. */
		orderNumber: v.string(),
		dayKey: v.string(), // YYYY-MM-DD Prague
		dailySeq: v.number(),
		status: orderStatus,
		source: orderSource,
		fulfillment: fulfillment,
		tableId: v.optional(v.id('tables')),
		sessionId: v.optional(v.id('tableSessions')),
		/** Totals in haléř (Cents). Server-authoritative; recomputed at submit. */
		subtotal: v.number(),
		tax: v.number(),
		total: v.number(),
		/** Effective VAT rate snapshot at submission. */
		vatRate: v.number(),
		settled: v.boolean(),
		settlement: v.optional(settlementKind),
		/** Optimistic-concurrency token, mirrors the domain machine. */
		stateVersion: v.number(),
		customerName: v.optional(v.string()),
		customerPhone: v.optional(v.string()),
		notes: v.optional(v.string()),
		/** Pre-order fulfilment target (epoch ms). Absent = ASAP. Validated ≥ 15 min ahead. */
		scheduledFor: v.optional(v.number()),
		cancelReason: v.optional(v.string()),
		createdAt: v.number(),
		updatedAt: v.number(),
		completedAt: v.optional(v.number()),
	})
		.index('by_status', ['status', 'createdAt'])
		.index('by_table', ['tableId', 'createdAt'])
		.index('by_session', ['sessionId'])
		.index('by_day', ['dayKey', 'dailySeq'])
		.index('by_order_number', ['orderNumber'])
		.index('by_created', ['createdAt']),

	/** Line items, one row per order line, with history-preserving snapshots. */
	orderItems: defineTable({
		orderId: v.id('orders'),
		menuItemId: v.id('menuItems'),
		/** Snapshot — survives later menu edits. */
		nameSnapshot: v.string(),
		unitPrice: v.number(), // haléř, snapshot at order time
		quantity: v.number(),
		/** Validated option selections (group key → value or values). */
		selectedOptions: v.optional(v.any()),
		addOnPrices: v.optional(v.array(v.number())), // haléř
		effectiveVatRate: v.number(),
		lineSubtotal: v.number(), // haléř
		notes: v.optional(v.string()),
	}).index('by_order', ['orderId']),

	/** Daily order-number counters, one row per Prague day key. */
	orderSequences: defineTable({
		dayKey: v.string(),
		lastSeq: v.number(),
	}).index('by_day', ['dayKey']),

	// ── Payments (provider-agnostic; stub in local) ──────────────────────────
	payments: defineTable({
		orderId: v.id('orders'),
		provider: v.string(), // 'stub' | 'comgate' | 'stripe' (see lib/payments/router.ts)
		status: paymentStatus,
		amount: v.number(), // haléř
		method: settlementKind,
		/** Idempotency key so a retried capture never double-charges. */
		idempotencyKey: v.string(),
		/** Provider intent/transaction id (authorize/PaymentIntent), distinct from the capture ref. */
		intentRef: v.optional(v.string()),
		/** Provider capture reference (set once captured). */
		externalRef: v.optional(v.string()),
		createdAt: v.number(),
		updatedAt: v.number(),
	})
		.index('by_order', ['orderId'])
		.index('by_idempotency', ['idempotencyKey']),

	/**
	 * Append-only payment audit trail (spec: payment-providers / online-payments).
	 * Every payment-relevant event leaves an immutable row so each money state
	 * change is explainable, and `eventKey` (provider event id) makes duplicate
	 * webhook deliveries an idempotent no-op via `by_event_key`.
	 */
	paymentEvents: defineTable({
		orderId: v.id('orders'),
		paymentId: v.optional(v.id('payments')),
		provider: v.string(),
		type: v.union(
			v.literal('authorize'),
			v.literal('capture'),
			v.literal('refund'),
			v.literal('void'),
			v.literal('webhook_received'),
			v.literal('webhook_rejected'),
			v.literal('reconcile')
		),
		fromStatus: v.optional(paymentStatus),
		toStatus: v.optional(paymentStatus),
		externalRef: v.optional(v.string()),
		/** Provider event id for webhook idempotency; absent for local-origin events. */
		eventKey: v.optional(v.string()),
		detail: v.optional(v.string()),
		createdAt: v.number(),
	})
		.index('by_order', ['orderId'])
		.index('by_payment', ['paymentId'])
		.index('by_event_key', ['eventKey']),

	// ── Reservations (ported from site) ──────────────────────────────────────
	reservations: defineTable({
		reservationType: v.optional(v.union(v.literal('table'), v.literal('space'))),
		tableId: v.optional(v.id('tables')),
		guestName: v.string(),
		phone: v.string(),
		email: v.optional(v.string()),
		partySize: v.number(),
		date: v.string(),
		timeSlot: v.string(),
		endTime: v.optional(v.string()),
		eventType: v.optional(v.string()),
		status: reservationStatus,
		notes: v.optional(v.string()),
		specialRequests: v.optional(v.string()),
		createdAt: v.number(),
		updatedAt: v.number(),
		confirmedAt: v.optional(v.number()),
	})
		.index('by_date', ['date', 'timeSlot'])
		.index('by_table', ['tableId', 'date'])
		.index('by_status', ['status', 'date'])
		.index('by_phone', ['phone']),

	// ── Auth (owner/manager/staff) ───────────────────────────────────────────
	adminUsers: defineTable({
		email: v.string(),
		passwordHash: v.string(), // SHA-256 today; F4: Argon2id before prod
		name: v.string(),
		role: adminRole,
		isActive: v.boolean(),
		lastLoginAt: v.optional(v.number()),
		createdAt: v.number(),
		updatedAt: v.number(),
	})
		.index('by_email', ['email'])
		.index('by_role', ['role', 'isActive']),

	adminSessions: defineTable({
		userId: v.id('adminUsers'),
		token: v.string(),
		expiresAt: v.number(),
		createdAt: v.number(),
		userAgent: v.optional(v.string()),
		ipAddress: v.optional(v.string()),
	})
		.index('by_token', ['token'])
		.index('by_user', ['userId'])
		.index('by_expires', ['expiresAt']),

	// ── Display Layouts ──────────────────────────────────────────────────────
	displayLayouts: defineTable({
		layoutType: v.string(),
		pageType: v.string(),
		config: v.any(),
		isActive: v.boolean(),
	})
		.index('by_page_type', ['pageType', 'isActive'])
		.index('by_active', ['isActive']),

	/** Display session telemetry — one row per mounted menu/TV surface. Written by
	 *  the menu surfaces' <AnalyticsTracker> (start on mount, end on unmount).
	 *  Centralized from the legacy web-menu backend so every surface reports to
	 *  the canonical deployment. */
	displayAnalytics: defineTable({
		sessionId: v.string(),
		displayType: v.string(), // "mobile" | "tv"
		startedAt: v.number(),
		endedAt: v.optional(v.number()),
		viewportSize: v.optional(v.object({ width: v.number(), height: v.number() })),
	})
		.index('by_type', ['displayType'])
		.index('by_date', ['startedAt'])
		.index('by_session', ['sessionId']),
});
