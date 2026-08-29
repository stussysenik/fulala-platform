<script lang="ts">
	/**
	 * CanvasFrame — the locked page at native design-px size, with optional
	 * safe-area and bleed guides. This is the actual export surface: a PNG/PDF
	 * is rasterised from exactly this element, so what renders here is the
	 * deliverable. Guides are editor chrome and are suppressed for export/TV.
	 */
	import type { PageFormat } from '../formats';

	export let format: PageFormat;
	/** Page background; defaults to paper white. */
	export let background = '#ffffff';
	/** Show the safe-area + bleed overlay (editor only). */
	export let guides = false;
</script>

<div
	class="canvas-frame"
	data-export-frame
	style:width={`${format.px.width}px`}
	style:height={`${format.px.height}px`}
	style:background
>
	<slot />

	{#if guides}
		<div class="guide safe" style:inset={`${format.safe}px`}></div>
		{#if format.bleedMm > 0}
			<div class="guide bleed-label">bleed {format.bleedMm}mm</div>
		{/if}
	{/if}
</div>

<style>
	.canvas-frame {
		position: relative;
		overflow: hidden;
		box-sizing: border-box;
	}
	.guide {
		position: absolute;
		pointer-events: none;
	}
	.safe {
		border: 1px dashed color-mix(in srgb, #2563eb 50%, transparent);
		border-radius: 2px;
	}
	.bleed-label {
		top: 6px;
		right: 8px;
		font: 500 11px/1 'DM Mono', monospace;
		letter-spacing: 0.05em;
		color: #b45309;
		background: #fffbeb;
		padding: 2px 6px;
		border-radius: 4px;
	}
</style>
