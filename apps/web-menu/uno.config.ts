import { defineConfig, presetWind3, presetAttributify } from 'unocss';

/**
 * UnoCSS engine for the Fulala platform storefront (apps/web-menu).
 *
 * - presetWind3:        Tailwind-v3-compatible utilities (keeps the existing
 *                       `grid`, `text-xs`, `rounded-md`, stone/rose/emerald
 *                       classes working pixel-for-pixel — no class rewrites).
 * - presetAttributify:  opt-in attributify syntax on new/touched components.
 *
 * Design tokens stay in `src/lib/styles/tokens.css` (CSS custom properties,
 * incl. the `[data-mode="tv"]` overrides) — the runtime theme engine is
 * untouched. This file only owns the utility engine + the overflow safety net.
 */
export default defineConfig({
	presets: [presetWind3(), presetAttributify()],

	/**
	 * Overflow-guard preflights — D9. This is the actual guarantee that
	 * "nothing overflowing or overlapping enters out from the rendering engine":
	 * structural CSS that holds regardless of which utilities a component uses.
	 */
	preflights: [
		{
			layer: 'overflow-guard',
			getCSS: () => `
				/* No horizontal scroll can ever escape the document. */
				html, body { max-width: 100%; overflow-x: clip; }

				/* Replaced elements never burst their container. */
				img, video, svg, canvas, iframe, embed, object {
					max-width: 100%;
					height: auto;
				}

				/* Flex/grid children may shrink below content size, so long
				   words/URLs/Chinese strings wrap instead of forcing overflow. */
				:where(*) { min-width: 0; min-height: 0; }

				/* Long unbreakable tokens (bilingual names, prices) wrap. */
				:where(p, h1, h2, h3, h4, h5, h6, span, a, li, td, th) {
					overflow-wrap: break-word;
				}
			`
		}
	],

	// Ordering: our overflow-guard layer sits just above the reset so component
	// utilities still win, but media/overflow safety always applies.
	layers: {
		'overflow-guard': 1,
		default: 10
	}
});
