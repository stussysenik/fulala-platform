<script lang="ts">
	/**
	 * FitStage — scales a fixed design-px box to fit the available area, never
	 * clipping, never upscaling past 1:1. Same fit math the SectionComposer
	 * preview uses, extracted so the editor, the format-picker thumbnails, and
	 * the export pre-flight all share one implementation.
	 *
	 * It only does the geometry; what goes inside the box is the slot. `scale`
	 * is exposed back to the parent (bind:scale) because editor hit-testing
	 * needs to convert pointer px → design px.
	 */
	export let width: number;
	export let height: number;
	/** Upper bound on zoom; 1 keeps it pixel-honest for previews. */
	export let maxScale = 1;
	/** Reported back to the parent for pointer→design coordinate mapping. */
	export let scale = 0;

	let stageW = 0;
	let stageH = 0;

	$: scale =
		stageW && stageH && width && height
			? Math.min(stageW / width, stageH / height, maxScale)
			: 0;
	$: offsetX = Math.max(0, (stageW - width * scale) / 2);
	$: offsetY = Math.max(0, (stageH - height * scale) / 2);
</script>

<div class="fit-stage" bind:clientWidth={stageW} bind:clientHeight={stageH}>
	<div
		class="fit-box"
		style:width={`${width}px`}
		style:height={`${height}px`}
		style:transform={`translate(${offsetX}px, ${offsetY}px) scale(${scale})`}
	>
		<slot />
	</div>
</div>

<style>
	.fit-stage {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}
	.fit-box {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: top left;
	}
</style>
