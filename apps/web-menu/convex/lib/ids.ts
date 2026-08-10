/**
 * Pure helpers for crypto-secure QR tokens and Prague day keys.
 * No Convex tables here — safe to import from mutations/actions.
 */

const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/**
 * 128-bit CSPRNG bearer token, base64url-encoded (22 chars), URL-safe.
 * This is the secret carried in the scan URL — unguessable and non-enumerable,
 * unlike the legacy human "TBL-A1" codes. Must be called from a mutation/action
 * (crypto.getRandomValues is not available in deterministic queries).
 */
export function generateQrToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += BASE64URL[b0 >> 2];
    out += BASE64URL[((b0 & 3) << 4) | (b1 >> 4)];
    if (i + 1 < bytes.length) out += BASE64URL[((b1 & 15) << 2) | (b2 >> 6)];
    if (i + 2 < bytes.length) out += BASE64URL[b2 & 63];
  }
  return out;
}

/** YYYY-MM-DD in Europe/Prague — the daily seating/provisioning reset key. */
export function pragueDayKey(now: number = Date.now()): string {
  // en-CA yields ISO-style YYYY-MM-DD; timeZone does the Prague conversion.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now));
}

/**
 * A slot's start as a UTC instant, interpreting `date` ("YYYY-MM-DD") + `time`
 * ("HH:mm") as Europe/Prague *wall-clock* time. The bound preorder's `dueAt`
 * uses this so the kitchen board and the capacity query agree on which slot an
 * order belongs to. DST-safe: the offset is solved against itself (one
 * refinement closes the gap on the rare clock-change boundary).
 *
 * Only called from mutations/actions — like `pragueDayKey` it relies on
 * `Intl` and must not run inside a deterministic query.
 */
export function slotDueAtMs(date: string, time: string): number {
	const [y, m, d] = date.split("-").map(Number);
	const [hh, mm] = time.split(":").map(Number);
	const wallAsUtc = Date.UTC(y, m - 1, d, hh, mm, 0);
	let instant = wallAsUtc;
	for (let i = 0; i < 2; i++) {
		instant = wallAsUtc - pragueOffsetMs(instant);
	}
	return instant;
}

/** How far Europe/Prague wall-clock is ahead of UTC at instant `at` (ms). */
function pragueOffsetMs(at: number): number {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: "Europe/Prague",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hour12: false,
	}).formatToParts(new Date(at));
	const value = (type: string) => Number(parts.find((p) => p.type === type)!.value);
	return (
		Date.UTC(
			value("year"),
			value("month") - 1,
			value("day"),
			value("hour"),
			value("minute"),
			value("second"),
		) - at
	);
}

/** Hour-of-day (0–23) in Europe/Prague — the bucket for serving-trends by hour. */
export function pragueHour(now: number): number {
  const hh = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Prague",
    hour: "2-digit",
    hour12: false,
  }).format(new Date(now));
  // "24" can appear for midnight in some engines; normalize to 0.
  return parseInt(hh, 10) % 24;
}
