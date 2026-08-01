<script lang="ts">
	/**
	 * Section node — backward-compat bridge. Renders a migrated legacy section
	 * through the proven SECTION_REGISTRY component, so pages converted from the
	 * old composer keep showing exactly as before. These components self-fetch
	 * via Convex, so this node only renders inside the live app (not the offline
	 * static-data preview).
	 */
	import type { SectionNode } from '../../document';
	import { SECTION_REGISTRY } from '$lib/components/sections/registry';

	export let node: SectionNode;
	$: def = SECTION_REGISTRY[node.sectionType];
</script>

{#if def}
	{#key JSON.stringify(node.props)}
		<svelte:component this={def.component} {...node.props} />
	{/key}
{:else}
	<div class="unknown-section">Unknown section “{node.sectionType}”.</div>
{/if}

<style>
	.unknown-section {
		padding: 16px;
		border: 1px dashed #e7b4ab;
		border-radius: 12px;
		color: #9a2b1a;
		font: 500 14px 'DM Mono', monospace;
	}
</style>
