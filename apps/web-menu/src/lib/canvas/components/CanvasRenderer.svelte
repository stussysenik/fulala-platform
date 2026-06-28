<script lang="ts">
	/**
	 * CanvasRenderer — THE deliverable. Turns a CanvasDoc + a MenuDataSource into
	 * the framed page. One render path serves three surfaces:
	 *   - the editor preview (wrapped in FitStage)
	 *   - the live TV page
	 *   - the PNG/PDF export (rasterised from the frame element)
	 * so "looks exactly like the PDF" is structural, not aspirational.
	 *
	 * Backend-agnostic: it reads menu content only through the injected data
	 * port, and theme only through the doc.
	 */
	import { getFormatOrDefault } from '../formats';
	import type { CanvasDoc } from '../document';
	import type { MenuDataSource } from '../data';
	import { SPACING } from '../typography';
	import CanvasFrame from './CanvasFrame.svelte';
	import NodeView from './NodeView.svelte';
	import { autofit } from '../autofit';

	export let doc: CanvasDoc;
	export let data: MenuDataSource;
	/** Editor chrome (safe-area/bleed guides). Off for TV/export. */
	export let guides = false;

	$: format = getFormatOrDefault(doc.formatId);
	$: theme = doc.theme ?? {};
	$: flowGap = doc.mode === 'canvas' ? 0 : SPACING.lg;
	$: ordered = doc.mode === 'canvas' ? doc.nodes : [...doc.nodes].sort((a, b) => a.z - b.z);

	$: themeVars =
		(theme.accent ? `--color-accent:${theme.accent};` : '') +
		(theme.ink ? `--color-text:${theme.ink};` : '') +
		(theme.paper ? `--page-paper:${theme.paper};` : '');
</script>

<CanvasFrame {format} {guides} background={theme.paper ?? '#ffffff'}>
	<div
		class="canvas-flow"
		class:is-canvas={doc.mode === 'canvas'}
		style={themeVars}
		style:gap={`${flowGap}px`}
		style:padding={doc.mode === 'canvas' ? '0' : `${SPACING.xl}px`}
		use:autofit={{ enabled: doc.mode !== 'canvas' }}
	>
		{#each ordered as node (node.id)}
			<NodeView {node} mode={doc.mode} {data} frameWidth={format.px.width} />
		{/each}
	</div>
</CanvasFrame>

<style>
	.canvas-flow {
		width: 100%;
		height: 100%;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
	}
	/* Free-placement mode: children position themselves absolutely. */
	.is-canvas {
		display: block;
		position: absolute;
		inset: 0;
	}
</style>
