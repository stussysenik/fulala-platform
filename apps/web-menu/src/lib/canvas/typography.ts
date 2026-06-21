/**
 * Typography engine — the "fluid feel" layer.
 *
 * Every piece of text in the canvas is a *role* (display, headline, body,
 * price…), not a pile of ad-hoc font settings. A role carries the things that
 * actually make lettering feel considered: a modular size scale, tracking
 * (letter-spacing), leading (line-height), paragraph spacing, an optical
 * measure cap, and case. Defaults are tuned per role so a fresh text node
 * already reads well; the editor exposes the same knobs for overrides.
 *
 * The product's own typefaces (loaded locally via @fontsource, so exports have
 * no font-CORS surprises): Cormorant Garamond for display, Inter for running
 * text, DM Mono for labels/tabular numerals.
 *
 * Pure TS — shared by the editor, by Convex validation, and by vitest.
 */

export type TypeRole = 'display' | 'headline' | 'subhead' | 'body' | 'price' | 'caption' | 'label';

export type TextCase = 'none' | 'upper' | 'lower' | 'title';
export type TextAlign = 'left' | 'center' | 'right' | 'justify';
/** Line-breaking strategy — `balance` for headings, `pretty` for body (kills widows). */
export type TextWrap = 'normal' | 'balance' | 'pretty';

/**
 * Typography principles encoded as defaults (so the engine is opinionated, not
 * arbitrary). Each role applies the craft rule that fits it:
 *   - Size lives on a modular scale (a single ratio across the whole document).
 *   - Leading is inverse to size: display sets tight (~1.0–1.1), body opens
 *     (~1.45) for sustained reading.
 *   - Tracking is optical: large display tightens (negative em); uppercase
 *     labels/small text loosen (positive em) to stay legible.
 *   - Measure caps body at 45–75ch — the comfortable reading range — and is
 *     left off for prices/labels that must never wrap.
 *   - Headings `balance` (even line lengths), body `pretty` (no orphans).
 *   - Prices/labels use tabular figures so columns of numbers align.
 */
export interface TypeStyle {
	/** CSS font stack. */
	family: string;
	weight: number;
	/** Glyph size in DESIGN px (see formats.ts coordinate spaces). */
	size: number;
	/** Line-height as a multiple of `size`. */
	leading: number;
	/** Letter-spacing (tracking) in em — negative tightens display sizes. */
	tracking: number;
	/** Space after a paragraph, in em of the role's size. */
	paragraphSpacing: number;
	/** Optical line-length cap in ch; 0 = no cap. */
	measure: number;
	textCase: TextCase;
	align: TextAlign;
	/** Line-breaking strategy. */
	wrap: TextWrap;
	/** Tabular (monospaced) figures — keeps price columns aligned. */
	tabular: boolean;
}

const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = '"Inter", system-ui, sans-serif';
const MONO = '"DM Mono", ui-monospace, monospace';

/**
 * Modular scale: `base · ratio^step`. The default ratio is the "major third"
 * (1.25), a calm, restaurant-menu-appropriate rhythm. Rounded to whole design
 * px so glyphs land on the pixel grid.
 */
export function modularScale(base: number, step: number, ratio = 1.25): number {
	return Math.round(base * Math.pow(ratio, step));
}

/**
 * Per-role defaults, sized for the TV-portrait reference frame (1080 wide).
 * Other frames scale these via {@link scaleStyleToFrame}. Larger type gets
 * tighter tracking and leading (optical correction); small type opens up.
 */
export const TYPE_ROLES: Record<TypeRole, TypeStyle> = {
	display: {
		family: SERIF,
		weight: 700,
		size: modularScale(48, 4),
		leading: 1.02,
		tracking: -0.01,
		paragraphSpacing: 0.3,
		measure: 16,
		textCase: 'none',
		align: 'center',
		wrap: 'balance',
		tabular: false,
	},
	headline: {
		family: SERIF,
		weight: 600,
		size: modularScale(48, 2),
		leading: 1.1,
		tracking: 0,
		paragraphSpacing: 0.3,
		measure: 22,
		textCase: 'none',
		align: 'left',
		wrap: 'balance',
		tabular: false,
	},
	subhead: {
		family: SANS,
		weight: 600,
		size: modularScale(48, 0),
		leading: 1.2,
		tracking: 0.01,
		paragraphSpacing: 0.4,
		measure: 32,
		textCase: 'none',
		align: 'left',
		wrap: 'balance',
		tabular: false,
	},
	body: {
		family: SANS,
		weight: 400,
		size: 36,
		leading: 1.45,
		tracking: 0,
		paragraphSpacing: 0.75,
		measure: 50,
		textCase: 'none',
		align: 'left',
		wrap: 'pretty',
		tabular: false,
	},
	price: {
		family: MONO,
		weight: 500,
		size: 44,
		leading: 1.1,
		tracking: 0.01,
		paragraphSpacing: 0,
		measure: 0,
		textCase: 'none',
		align: 'right',
		wrap: 'normal',
		tabular: true,
	},
	caption: {
		family: SANS,
		weight: 400,
		size: 26,
		leading: 1.35,
		tracking: 0.01,
		paragraphSpacing: 0.5,
		measure: 44,
		textCase: 'none',
		align: 'left',
		wrap: 'pretty',
		tabular: false,
	},
	label: {
		family: MONO,
		weight: 500,
		size: 22,
		leading: 1.1,
		tracking: 0.14,
		paragraphSpacing: 0,
		measure: 0,
		textCase: 'upper',
		align: 'left',
		wrap: 'normal',
		tabular: true,
	},
};

/** A fresh, independently-editable copy of a role's defaults. */
export function styleForRole(role: TypeRole): TypeStyle {
	return { ...TYPE_ROLES[role] };
}

/**
 * Scale a style's metrics from the 1080-wide reference frame to another frame
 * width, so a "headline" reads proportionally the same on a 1920 board, an A4
 * sheet (794 design px) or a business card. Size and the absolute-ish metrics
 * scale; em-relative metrics (tracking, leading, paragraphSpacing, measure)
 * are ratios and stay put.
 */
const REFERENCE_FRAME_WIDTH = 1080;
export function scaleStyleToFrame(style: TypeStyle, frameWidth: number): TypeStyle {
	const k = frameWidth / REFERENCE_FRAME_WIDTH;
	return { ...style, size: Math.max(1, Math.round(style.size * k)) };
}

const CASE_TO_CSS: Record<TextCase, string> = {
	none: 'none',
	upper: 'uppercase',
	lower: 'lowercase',
	title: 'capitalize',
};

/** CSS declarations for a text style — the single place style → CSS happens. */
export function styleToCss(style: TypeStyle): Record<string, string> {
	const css: Record<string, string> = {
		'font-family': style.family,
		'font-weight': String(style.weight),
		'font-size': `${style.size}px`,
		'line-height': String(style.leading),
		'letter-spacing': `${style.tracking}em`,
		'text-transform': CASE_TO_CSS[style.textCase],
		'text-align': style.align,
		'text-wrap': style.wrap,
		// Kern + ligatures on; legibility-tuned rendering for print-grade output.
		'text-rendering': 'optimizeLegibility',
		'font-kerning': 'normal',
		'font-feature-settings': style.tabular ? '"tnum" 1, "kern" 1' : '"kern" 1, "liga" 1',
	};
	if (style.measure > 0) css['max-width'] = `${style.measure}ch`;
	return css;
}

/** Inline `style=""` string for a text node — convenience over {@link styleToCss}. */
export function styleToInline(style: TypeStyle): string {
	return Object.entries(styleToCss(style))
		.map(([k, v]) => `${k}:${v}`)
		.join(';');
}

/**
 * 8px-rhythm spacing scale — shared gaps/margins so canvas blocks breathe on a
 * consistent grid (the "sdf gaps and margins" the design asks for by default).
 */
export const SPACING = {
	xs: 8,
	sm: 16,
	md: 24,
	lg: 36,
	xl: 56,
	xxl: 88,
} as const;
export type SpacingToken = keyof typeof SPACING;
