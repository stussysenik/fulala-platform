/**
 * encode.ts — pure token → render payloads (capability `qr-rotation`).
 *
 * Builds the scan URL and the print-card payload from a token. The public base
 * URL is injected (never hardcoded) so the same code renders localhost in dev
 * and the live domain in prod. No network, no DOM — pure string work.
 */

export function tokenToUrl(token: string, baseUrl: string): string {
	const base = baseUrl.replace(/\/+$/, '');
	return `${base}/t/${encodeURIComponent(token)}`;
}

export interface PrintPayload {
	readonly url: string;
	readonly label: string;
	readonly venue: string;
}

export function tokenForPrint(token: string, label: string, venue: string, baseUrl: string): PrintPayload {
	return { url: tokenToUrl(token, baseUrl), label, venue };
}
