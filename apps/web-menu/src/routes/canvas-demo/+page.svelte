<script lang="ts">
	/**
	 * Renderer verification route (dev only). Renders the demo document through
	 * the real CanvasRenderer + FitStage against static data, with a format
	 * switcher so the aspect-ratio framing can be eyeballed across TV/print/
	 * social. Not linked in nav; used for image-verification during the build.
	 */
	import CanvasRenderer from '$lib/canvas/components/CanvasRenderer.svelte';
	import FitStage from '$lib/canvas/components/FitStage.svelte';
	import { demoData, demoDoc } from '$lib/canvas/fixtures';
	import { PAGE_FORMATS } from '$lib/canvas/formats';
	import type { LayoutMode } from '$lib/canvas/document';

	let doc = demoDoc();
	let formatId = doc.formatId;
	let mode: LayoutMode = doc.mode;

	$: doc = { ...doc, formatId, mode };
</script>

<div class="demo">
	<div class="controls">
		<label>Format
			<select bind:value={formatId}>
				{#each PAGE_FORMATS as f}
					<option value={f.id}>{f.label} · {f.px.width}×{f.px.height}</option>
				{/each}
			</select>
		</label>
		<label>Mode
			<select bind:value={mode}>
				<option value="flow">flow</option>
				<option value="canvas">canvas</option>
				<option value="document">document</option>
			</select>
		</label>
	</div>
	<div class="stage">
		<FitStage
			width={PAGE_FORMATS.find((f) => f.id === formatId)?.px.width ?? 1080}
			height={PAGE_FORMATS.find((f) => f.id === formatId)?.px.height ?? 1920}
		>
			<CanvasRenderer {doc} data={demoData} guides />
		</FitStage>
	</div>
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		height: 100vh;
		padding: 16px;
		gap: 12px;
		box-sizing: border-box;
		background: #ece9e2;
		font-family: 'Inter', system-ui, sans-serif;
	}
	.controls {
		display: flex;
		gap: 16px;
	}
	.controls label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font: 500 11px 'DM Mono', monospace;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: #6b6b6b;
	}
	.controls select {
		padding: 6px 8px;
		border: 1px solid #d9d5ca;
		border-radius: 6px;
		font-family: 'Inter', sans-serif;
	}
	.stage {
		flex: 1;
		min-height: 0;
	}
	.frame-host {
		width: 100%;
		height: 100%;
	}
</style>
