<script lang="ts">
	/**
	 * LockedMenuPage — the single locked, print-like menu page (1080×1920) shared
	 * by every surface: the live TV route, the public /preview, the /admin
	 * "restaurant states" browser, and the PDF/PNG export. It is purely
	 * presentational — it never fetches; callers inject what to show — so the
	 * SAME pixels render for live, historical snapshot, published version, and
	 * export. Containment is guaranteed by `use:autofit`: the composition is
	 * scaled down only when it would overflow, so the page never crops or
	 * truncates.
	 *
	 * Two content paths:
	 *   • `sections`   → SectionRenderer (live published config / a version)
	 *   • `categories` → a stack of TvCategory (a snapshot or the full menu)
	 * Falls back to the default <slot/> when neither is given.
	 *
	 * The host gives this component a 1080×1920 box (the rotation wrapper on TV,
	 * a fixed frame inside PreviewStage); `.tv-portrait-page` fills it.
	 */
	import '$lib/styles/tv-portrait.css';
	import TvPortraitHeader from '$lib/components/tv/TvPortraitHeader.svelte';
	import TvPortraitFooter from '$lib/components/tv/TvPortraitFooter.svelte';
	import TvCategory from '$lib/components/tv/TvCategory.svelte';
	import SectionRenderer from '$lib/components/sections/SectionRenderer.svelte';
	import { autofit } from '$lib/canvas/autofit';
	import type { Doc } from '../../../../convex/_generated/dataModel';
	import type { SectionInstance } from '$lib/components/sections/types';

	/** Header clock text; '' hides the clock. */
	export let currentTime = '';
	/** Holiday decor emoji appended to the brand. */
	export let holidayEmoji = '';
	/** Accent color override (holiday swap). */
	export let accentColor: string | undefined = undefined;
	/** Master display switch — false shows the branded standby. */
	export let displayActive = true;

	/** Content path 1 — composition config (live published / a version). */
	export let sections: SectionInstance[] | null = null;
	/** Content path 2 — explicit categories with items (snapshot / full menu). */
	export let categories: Array<{ category: Doc<'categories'>; items: Doc<'menuItems'>[] }> | null =
		null;

	/** Page-level overrides spread over section props (kill switches win). */
	export let overrides: Record<string, unknown> = {};
	/** Display flags for the categories path. */
	export let showImages = true;
	export let showChinese = true;
	export let showAllergens = true;
</script>

<div class="tv-portrait-page" style:--color-accent={accentColor || undefined}>
	{#if displayActive}
		<TvPortraitHeader {currentTime} {holidayEmoji} />
		<main class="tv-portrait-content">
			<div class="tv-fit" use:autofit>
				{#if sections}
					<SectionRenderer {sections} {overrides} />
				{:else if categories}
					{#each categories as c (c.category._id ?? c.category.name)}
						<TvCategory
							category={c.category}
							items={c.items}
							fill={categories.length === 1}
							showTitle={categories.length > 1}
							{showImages}
							{showChinese}
							{showAllergens}
						/>
					{/each}
				{:else}
					<slot />
				{/if}
			</div>
		</main>
		<TvPortraitFooter />
	{:else}
		<div class="tv-standby">
			<img src="/images/fulala-logo.jpg" alt="Fulala" class="tv-standby-logo" />
			<div class="tv-standby-name">FULALA.CZ</div>
		</div>
	{/if}
</div>

<style>
	.tv-portrait-page {
		width: 100%;
		height: 100%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		padding: var(--tv-page-pad-y, 28px) var(--tv-page-pad-x, 40px);
		background: var(--color-bg, #ffffff);
		font-family: var(--font-body, 'Inter', sans-serif);
		box-sizing: border-box;
	}

	.tv-portrait-content {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	/* The autofit target: fills the content area, and when the locked
	   composition is taller than the page it is scaled down to fit (see
	   $lib/canvas/autofit). Default to filling so short menus still breathe. */
	.tv-fit {
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
	}

	.tv-standby {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 32px;
	}

	.tv-standby-logo {
		width: 220px;
		height: 220px;
		object-fit: contain;
		border-radius: 50%;
		opacity: 0.9;
	}

	.tv-standby-name {
		font-family: var(--font-headline, 'Cormorant Garamond', serif);
		font-size: 56px;
		font-weight: 700;
		color: var(--color-text-muted, #6b6b6b);
		letter-spacing: 0.06em;
	}
</style>
