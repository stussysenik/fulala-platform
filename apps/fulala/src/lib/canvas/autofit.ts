/**
 * autofit — fit a locked, print-like composition into its frame, measured in
 * real pixels. Containment is an invariant of the renderer: rendered state must
 * never overflow its frame, so the export/TV never crops and never truncates.
 *
 * The page is not reflow-responsive: it is one fixed composition (think a print
 * page) scaled onto whatever surface shows it. The one thing a fixed page must
 * never do is clip — if the content is taller than the page, the export looks
 * broken. This action guarantees the whole composition stays contained:
 *
 *   • content shorter than the frame → leave it to the frame's own flex
 *     distribution (space-evenly etc.), scale 1. Short pages still breathe.
 *   • content taller than the frame  → scale the whole block down uniformly so
 *     the entire export fits, preserving print proportions. Never clips.
 *
 * Measures `frame.clientHeight` vs the content's natural `scrollHeight` and
 * re-runs on any size/content change (ResizeObserver). The node's parent is the
 * frame; the node is the thing that scales. Pass `{ enabled: false }` to make
 * it a no-op (e.g. free-placement canvas mode where geometry is hand-authored).
 */
export interface AutofitOptions {
	enabled?: boolean;
}

export function autofit(node: HTMLElement, options: AutofitOptions = {}) {
	const frame = node.parentElement;
	if (!frame) return;

	let enabled = options.enabled !== false;
	let raf = 0;
	let busy = false;

	const clear = () => {
		node.style.transform = '';
		node.style.height = '';
		node.style.transformOrigin = '';
	};

	const fit = () => {
		raf = 0;
		if (!enabled) {
			clear();
			return;
		}
		busy = true;

		// Reset to the natural, frame-filling state so the measurement is honest
		// (scrollHeight reports true content height even when it overflows).
		node.style.transform = 'none';
		node.style.height = '100%';

		const frameH = frame.clientHeight;
		const natH = node.scrollHeight;

		if (frameH > 0 && natH > frameH + 1) {
			// Give the block the room it needs, then scale that down to the frame.
			// The result fills the page top-to-bottom with no clipping.
			node.style.height = `${natH}px`;
			node.style.transformOrigin = 'top center';
			node.style.transform = `scale(${frameH / natH})`;
		}

		// Let the mutation-triggered observer callbacks settle before re-arming.
		requestAnimationFrame(() => {
			busy = false;
		});
	};

	const schedule = () => {
		if (busy || raf) return;
		raf = requestAnimationFrame(fit);
	};

	// ResizeObserver catches frame/viewport changes. But the node is pinned to
	// the frame height while resting, so content that *grows* (async data load,
	// a node added in the editor) doesn't change its border-box and RO stays
	// silent — a MutationObserver on the subtree catches those content changes.
	// We never mutate children (only node.style, an unobserved attribute), so
	// this can't feed back on itself.
	const ro = new ResizeObserver(schedule);
	ro.observe(frame);
	ro.observe(node);
	const mo = new MutationObserver(schedule);
	mo.observe(node, { childList: true, subtree: true, characterData: true });

	// Images load *after* layout: they grow the content without a DOM mutation
	// or a border-box change (the node is pinned to the frame height), so
	// neither observer fires. Catch their load on the capture phase, and re-fit
	// once the window settles, so a late-loading photo can't push content out of
	// the frame uncontained.
	node.addEventListener('load', schedule, true);
	if (typeof window !== 'undefined') window.addEventListener('load', schedule);

	schedule();

	return {
		update(next: AutofitOptions = {}) {
			const nextEnabled = next.enabled !== false;
			if (nextEnabled === enabled) return;
			enabled = nextEnabled;
			if (!enabled) clear();
			schedule();
		},
		destroy() {
			if (raf) cancelAnimationFrame(raf);
			ro.disconnect();
			mo.disconnect();
			node.removeEventListener('load', schedule, true);
			if (typeof window !== 'undefined') window.removeEventListener('load', schedule);
		}
	};
}
