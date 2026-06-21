<script lang="ts">
	/**
	 * Text node — renders a role-styled string through the typography engine.
	 * The single source of style→CSS is styleToInline, so editor, TV and export
	 * are pixel-identical.
	 */
	import type { TextNode } from '../../document';
	import { styleToInline } from '../../typography';

	export let node: TextNode;

	$: inline = styleToInline(node.style) + (node.color ? `;color:${node.color}` : '');
	$: showLocal = node.textLocal && node.textLocal !== node.text;
</script>

<div class="text-node" style={inline}>
	<span>{node.textLocal || node.text}</span>
	{#if showLocal}
		<span class="text-secondary">{node.text}</span>
	{/if}
</div>

<style>
	.text-node {
		white-space: pre-wrap;
		word-break: break-word;
	}
	.text-secondary {
		display: block;
		opacity: 0.6;
		font-weight: 400;
	}
</style>
