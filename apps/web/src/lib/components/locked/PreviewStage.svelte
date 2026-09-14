<script lang="ts">
	/**
	 * PreviewStage — the web viewer for a locked, fixed-size deliverable. The
	 * design is print-like: it does not reflow, it scales. Two modes, both with
	 * the zoom level always shown so you can trust what you're looking at:
	 *
	 *   • Fit  — scale the WxH frame down to fit the available area (letterboxed,
	 *            never upscaled past 1:1). Badge reads "Fit NN%".
	 *   • 100% — render at true 1:1 pixels, scrollable on both axes so the full
	 *            export is reachable at all costs. Badge reads "100%".
	 *
	 * The locked content goes in the default slot; the host passes the design
	 * size (width/height). A "sizer" wrapper takes the *scaled* dimensions so the
	 * scroll container sees the real visual size (correct centering in fit mode,
	 * correct scrollbars at 100%). Used by /preview, /admin/states, the editor.
	 */
	export let width: number;
	export let height: number;
	/** 'fit' | 'actual'. Defaults to fit. */
	export let mode: 'fit' | 'actual' = 'fit';
	/** Show the Fit/100% toggle + zoom badge. */
	export let controls = true;

	const PAD = 16;
	let stageW = 0;
	let stageH = 0;

	// Fit scale: same math as canvas/FitStage — never upscale past 1:1.
	$: availW = Math.max(0, stageW - PAD * 2);
	$: availH = Math.max(0, stageH - PAD * 2);
	$: fitScale = availW && availH && width && height ? Math.min(availW / width, availH / height, 1) : 0;
	$: scale = mode === 'actual' ? 1 : fitScale;
	$: zoomPct = Math.round(scale * 100);
</script>

<div class="preview-stage" class:actual={mode === 'actual'}>
	{#if controls}
		<div class="preview-toolbar">
			<div class="seg" role="group" aria-label="Zoom mode">
				<button class:on={mode === 'fit'} on:click={() => (mode = 'fit')}>Fit</button>
				<button class:on={mode === 'actual'} on:click={() => (mode = 'actual')}>100%</button>
			</div>
			<span class="zoom-badge">{mode === 'actual' ? '100%' : `Fit ${zoomPct}%`}</span>
		</div>
	{/if}

	<div class="preview-scroll" bind:clientWidth={stageW} bind:clientHeight={stageH}>
		<div class="preview-sizer" style:width={`${width * scale}px`} style:height={`${height * scale}px`}>
			<div
				class="preview-frame"
				style:width={`${width}px`}
				style:height={`${height}px`}
				style:transform={`scale(${scale})`}
			>
				<slot />
			</div>
		</div>
	</div>
</div>

<style>
	.preview-stage {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: 100%;
		min-height: 0;
		background: #1c1b19;
	}

	.preview-toolbar {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 12px;
		flex-shrink: 0;
		background: #111;
		border-bottom: 1px solid #000;
	}
	.seg {
		display: inline-flex;
		border: 1px solid #3a3833;
		border-radius: 7px;
		overflow: hidden;
	}
	.seg button {
		border: none;
		background: #232220;
		color: #b6b1a6;
		padding: 5px 14px;
		font: 600 12px 'Inter', system-ui, sans-serif;
		cursor: pointer;
	}
	.seg button.on {
		background: #f7ece9;
		color: #1c1b19;
	}
	.zoom-badge {
		font: 500 11px 'DM Mono', ui-monospace, monospace;
		color: #cfcabf;
		letter-spacing: 0.04em;
	}

	.preview-scroll {
		flex: 1;
		min-height: 0;
		overflow: auto;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 16px;
		box-sizing: border-box;
	}
	/* At 100% the content overflows; pin to the start so flexbox doesn't clip
	   the top/left of the scrollable area. */
	.preview-stage.actual .preview-scroll {
		align-items: flex-start;
		justify-content: flex-start;
	}

	.preview-sizer {
		position: relative;
		flex: none;
		margin: auto;
	}
	.preview-stage.actual .preview-sizer {
		margin: 0;
	}

	.preview-frame {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: top left;
		background: #fff;
		box-shadow: 0 8px 40px rgba(0, 0, 0, 0.5);
	}
</style>
