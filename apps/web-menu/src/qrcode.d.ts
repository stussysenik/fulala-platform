/**
 * Minimal typed surface for the `qrcode` package — just the calls we use.
 * Keeps the QR component fully type-checked without pulling in @types/qrcode
 * (avoided here to keep the dependency tree small).
 */
declare module 'qrcode' {
	export interface QRCodeToStringOptions {
		type?: 'svg' | 'utf8' | 'terminal';
		errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
		margin?: number;
		width?: number;
		color?: { dark?: string; light?: string };
	}
	export function toString(text: string, options?: QRCodeToStringOptions): Promise<string>;
	export function toDataURL(text: string, options?: Record<string, unknown>): Promise<string>;
	const _default: { toString: typeof toString; toDataURL: typeof toDataURL };
	export default _default;
}
