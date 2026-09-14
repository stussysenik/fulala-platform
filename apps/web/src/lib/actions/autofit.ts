/**
 * Svelte action: shrinks a TV item list's `--tv-fit-scale` custom property
 * when its rendered content overflows the box, so a category that grows
 * past its originally-authored item count degrades gracefully instead of
 * clipping. Every `--tv-*-size` token in `tv-portrait.css` is defined in
 * terms of this variable, floored at the design system's legibility limits —
 * see `apps/web-menu/src/lib/design/tv-design-system.md`.
 *
 * Two observers, not a one-shot mount check: ResizeObserver catches the
 * available box changing (viewport/orientation); MutationObserver catches
 * the content changing (Convex category data resolving after mount).
 *
 * Predictive start: TvCategory computes a `--tv-predicted-scale` from known
 * dimensions (content area, item count, per-item height) and passes it here.
 * We start scaling from that prediction instead of 1.0, so a 10-item list
 * begins at ~0.56 instead of full-size — fewer correction passes, and the
 * layout never visibly "pops" from oversized to fitted.
 */
// Gaps, padding, and borders don't shrink with the font-size tokens, so one
// ratio pass undershoots (the scalable portion of the box is smaller than the
// whole). Re-measure a handful of times, tightening the scale until it
// converges or the floor stops any further shrink.
const MAX_ITERATIONS = 6;

export function autofit(node: HTMLElement, predictedScale: number = 1) {
	const measure = () => {
		// Start from the predicted scale (set by TvCategory from known dims)
		// instead of 1.0 — closer to the answer, fewer visible corrections.
		const startScale = predictedScale;
		node.style.setProperty('--tv-fit-scale', String(startScale));
		let scale = startScale;
		for (let i = 0; i < MAX_ITERATIONS; i++) {
			const { scrollHeight, clientHeight } = node;
			if (clientHeight <= 0 || scrollHeight <= clientHeight) break;
			scale = Math.max(0, Math.min(1, scale * (clientHeight / scrollHeight)));
			node.style.setProperty('--tv-fit-scale', String(scale));
		}
	};

	const resizeObserver = new ResizeObserver(measure);
	resizeObserver.observe(node);

	const mutationObserver = new MutationObserver(measure);
	mutationObserver.observe(node, { childList: true, subtree: true, characterData: true });

	measure();

	return {
		destroy() {
			resizeObserver.disconnect();
			mutationObserver.disconnect();
		}
	};
}
