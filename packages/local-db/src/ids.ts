/**
 * Pure helpers for crypto-secure QR tokens and Prague day Keys.
 *
 * Port of apps/web-menu/convex/lib/ids.ts for the local backend. No Convex
 * dependency — safe to import from the Hono API. `crypto.getRandomValues` is
 * available in both Node 18+ and browsers via globalThis.crypto.
 */

const BASE64URL =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/**
 * 128-bit CSPRNG bearer token, base64url-encoded (22 chars), URL-safe.
 * Mirrors the Convex generator byte-for-byte so tokens are interchangeable.
 */
export function generateQrToken(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]!;
    const b1 = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    out += BASE64URL[b0 >> 2];
    out += BASE64URL[((b0 & 3) << 4) | (b1 >> 4)];
    if (i + 1 < bytes.length) out += BASE64URL[((b1 & 15) << 2) | (b2 >> 6)];
    if (i + 2 < bytes.length) out += BASE64URL[b2 & 63];
  }
  return out;
}

/** YYYY-MM-DD in Europe/Prague — the daily seating/provisioning reset key. */
export function pragueDayKey(now: number = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now));
}
