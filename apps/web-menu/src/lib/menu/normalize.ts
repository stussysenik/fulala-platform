/**
 * Live-menu normalizer — the validation gate that prevents a partial mirror.
 *
 * The sync pipeline fetches the live menu over HTTP, then runs every item
 * through this function before any write. If ANY item fails, the whole
 * normalization throws — the write layer never sees a half-valid payload.
 * That is what keeps the mirror either complete or untouched (spec: "a sync
 * that fails to parse aborts before any write").
 *
 * Pure on purpose: no Convex, no fetch, no clock. Same input always yields
 * the same output and the argument is never mutated, so the diff layer can
 * reason about it and the tests can pin it.
 */

export const DIETARY_TAGS = [
	"vegetarian",
	"vegan",
	"contains-seafood",
	"contains-pork",
	"contains-beef",
	"contains-chicken",
	"contains-nuts",
	"gluten-free",
	"dairy-free",
	"halal",
	"kosher",
] as const;

export type DietaryTag = (typeof DIETARY_TAGS)[number];

const DIETARY_SET = new Set<string>(DIETARY_TAGS);

/** Raw shape as it arrives from the live-menu HTTP endpoint (untrusted). */
export interface LiveMenuItem {
	name?: unknown;
	price?: unknown;
	categoryId?: unknown;
	isAvailable?: unknown;
	sortOrder?: number;
	description?: unknown;
	dietaryTags?: unknown;
	allergenCodes?: unknown;
	allergens?: unknown;
	imageUrl?: unknown;
	nameLocal?: unknown;
	nameChinese?: unknown;
	quantity?: unknown;
}

/** Clean shape matching the `menuItems` schema (minus sync-managed timestamps). */
export interface NormalizedItem {
	name: string;
	price: number;
	categoryId: string;
	isAvailable: boolean;
	sortOrder: number;
	description?: string;
	imageUrl?: string;
	nameLocal?: string;
	nameChinese?: string;
	quantity?: string;
	allergenCodes?: string[];
	allergens?: number[];
	dietaryTags?: DietaryTag[];
}

/**
 * Named, indexed error so the sync log can record exactly which item and
 * field rejected the payload. Carries the array index so a failure in a
 * 28-item menu points at the offending row.
 */
export class MenuNormalizationError extends Error {
	constructor(
		message: string,
		readonly field: string,
		readonly index: number,
	) {
		super(message);
		this.name = "MenuNormalizationError";
	}
}

function requireString(value: unknown, field: string, index: number): string {
	if (typeof value !== "string" || value.trim() === "") {
		throw new MenuNormalizationError(
			`item[${index}].${field} must be a non-empty string`,
			field,
			index,
		);
	}
	return value.trim();
}

/**
 * Parse a raw price into a whole-CZK integer. Accepts numbers and numeric
 * strings (e.g. "180", "180.50"); rounds to the nearest crown. Rejects
 * non-numeric, negative, or non-finite values.
 */
export function parsePrice(value: unknown, index: number): number {
	if (typeof value === "number") {
		if (!Number.isFinite(value) || value < 0) {
			throw new MenuNormalizationError(
				`item[${index}].price must be a non-negative finite number`,
				"price",
				index,
			);
		}
		return Math.round(value);
	}
	if (typeof value === "string") {
		const cleaned = value.replace(/[^\d.-]/g, "");
		const n = Number.parseFloat(cleaned);
		if (Number.isNaN(n) || !Number.isFinite(n) || n < 0) {
			throw new MenuNormalizationError(
				`item[${index}].price is not a valid non-negative number`,
				"price",
				index,
			);
		}
		return Math.round(n);
	}
	throw new MenuNormalizationError(
		`item[${index}].price must be a number or numeric string`,
		"price",
		index,
	);
}

function requireBoolean(value: unknown, field: string, index: number): boolean {
	if (typeof value !== "boolean") {
		throw new MenuNormalizationError(
			`item[${index}].${field} must be a boolean`,
			field,
			index,
		);
	}
	return value;
}

function normalizeDietaryTags(value: unknown, index: number): DietaryTag[] {
	if (!Array.isArray(value)) {
		throw new MenuNormalizationError(
			`item[${index}].dietaryTags must be an array`,
			"dietaryTags",
			index,
		);
	}
	const out: DietaryTag[] = [];
	for (const raw of value) {
		if (typeof raw !== "string") {
			throw new MenuNormalizationError(
				`item[${index}].dietaryTags contains a non-string tag`,
				"dietaryTags",
				index,
			);
		}
		const tag = raw.trim().toLowerCase();
		if (!DIETARY_SET.has(tag)) {
			throw new MenuNormalizationError(
				`item[${index}].dietaryTags has unknown tag "${raw}"`,
				"dietaryTags",
				index,
			);
		}
		out.push(tag as DietaryTag);
	}
	return out;
}

function normalizeStringArray(value: unknown, field: string, index: number): string[] {
	if (!Array.isArray(value)) {
		throw new MenuNormalizationError(
			`item[${index}].${field} must be an array`,
			field,
			index,
		);
	}
	return value.map((v, i) => {
		if (typeof v !== "string") {
			throw new MenuNormalizationError(
				`item[${index}].${field}[${i}] is not a string`,
				field,
				index,
			);
		}
		return v;
	});
}

function normalizeNumberArray(value: unknown, field: string, index: number): number[] {
	if (!Array.isArray(value)) {
		throw new MenuNormalizationError(
			`item[${index}].${field} must be an array`,
			field,
			index,
		);
	}
	return value.map((v, i) => {
		const n = typeof v === "string" ? Number.parseFloat(v) : v;
		if (typeof n !== "number" || !Number.isFinite(n)) {
			throw new MenuNormalizationError(
				`item[${index}].${field}[${i}] is not a valid number`,
				field,
				index,
			);
		}
		return n;
	});
}

function normalizeItem(raw: LiveMenuItem, index: number): NormalizedItem {
	const name = requireString(raw.name, "name", index);
	const price = parsePrice(raw.price, index);
	const categoryId = requireString(raw.categoryId, "categoryId", index);
	const isAvailable = requireBoolean(raw.isAvailable, "isAvailable", index);

	const item: NormalizedItem = {
		name,
		price,
		categoryId,
		isAvailable,
		sortOrder: typeof raw.sortOrder === "number" && Number.isFinite(raw.sortOrder)
			? raw.sortOrder
			: index,
	};

	if (raw.description !== undefined && raw.description !== null) {
		item.description = requireString(raw.description, "description", index);
	}
	if (raw.imageUrl !== undefined && raw.imageUrl !== null) {
		item.imageUrl = requireString(raw.imageUrl, "imageUrl", index);
	}
	if (raw.nameLocal !== undefined && raw.nameLocal !== null) {
		item.nameLocal = requireString(raw.nameLocal, "nameLocal", index);
	}
	if (raw.nameChinese !== undefined && raw.nameChinese !== null) {
		item.nameChinese = requireString(raw.nameChinese, "nameChinese", index);
	}
	if (raw.quantity !== undefined && raw.quantity !== null) {
		item.quantity = requireString(raw.quantity, "quantity", index);
	}
	if (raw.dietaryTags !== undefined && raw.dietaryTags !== null) {
		item.dietaryTags = normalizeDietaryTags(raw.dietaryTags, index);
	}
	if (raw.allergenCodes !== undefined && raw.allergenCodes !== null) {
		item.allergenCodes = normalizeStringArray(raw.allergenCodes, "allergenCodes", index);
	}
	if (raw.allergens !== undefined && raw.allergens !== null) {
		item.allergens = normalizeNumberArray(raw.allergens, "allergens", index);
	}

	return item;
}

/**
 * Normalize a full live-menu payload. Throws `MenuNormalizationError` on the
 * first invalid item — the whole payload is rejected, never partially
 * mirrored. Returns a new array; the input is never mutated.
 */
export function normalizeLiveMenu(rawItems: LiveMenuItem[]): NormalizedItem[] {
	if (!Array.isArray(rawItems)) {
		throw new MenuNormalizationError("payload must be an array", "root", -1);
	}
	return rawItems.map((raw, index) => normalizeItem(raw, index));
}
