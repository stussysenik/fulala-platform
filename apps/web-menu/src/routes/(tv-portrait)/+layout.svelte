<script lang="ts">
	import '$lib/styles/tv-portrait.css';
	import TvPortraitHeader from '$lib/components/tv/TvPortraitHeader.svelte';
	import TvPortraitFooter from '$lib/components/tv/TvPortraitFooter.svelte';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../convex/_generated/api';
	import { activeHolidays } from '$lib/domain/holidays';
	import { keepAwake } from '$lib/tv/webos';
	import { activeSeason } from '$lib/tv/seasonStore';
	import TvLiveCanvas from '$lib/components/tv/TvLiveCanvas.svelte';
	import SeasonDecor from '$lib/components/tv/SeasonDecor.svelte';
	import type { CanvasDoc } from '$lib/canvas/document';

	let currentTime = '';

	// Display master switch (admin "Display on" toggle). When a screen is
	// switched off in /admin/displays it shows a calm branded standby instead
	// of menu content — the TV stays on the same URL, no remote needed.
	const pageSettingsQuery = browser ? useQuery(api.settings.getPageSettings) : null;
	$: slug = $page.url.pathname.replace(/^\//, '');
	$: displayActive = ($pageSettingsQuery?.[slug] as { isActive?: boolean } | undefined)?.isActive ?? true;

	// Live canvas design for this screen, if one is published + toggled live in
	// /admin/canvas. Indexed by slug — same idiom as page-settings above, no
	// reactive-arg query. When present (and the display is on) it renders in
	// place of the section content; when absent every screen renders exactly as
	// before. getFullMenu is only subscribed by TvLiveCanvas, mounted below.
	const liveDocsQuery = browser ? useQuery(api.displayChannels.getLiveDocs, {}) : null;
	$: liveDoc = ($liveDocsQuery?.[slug] as CanvasDoc | undefined) ?? null;

	// Holiday decor: only when the owner explicitly enabled this holiday in
	// the dashboard (holiday-prefs memory). Decoration is deliberately tiny —
	// the holiday emoji in the header and one accent-color swap.
	const holidayPrefsQuery = browser ? useQuery(api.settings.getHolidayPrefs, {}) : null;
	$: holiday =
		activeHolidays(new Date()).find((h) => ($holidayPrefsQuery ?? {})[h.key] === 'enabled') ??
		null;

	// Debug grid overlay: `?grid=1` draws rulers over the shared page-padding,
	// header/footer, and item-band bounds so all three (tv-portrait) pages
	// can be checked by eye against the same rhythm. Dev-build only — never
	// available on the production signage URL, query param or not.
	$: gridDebug = import.meta.env.DEV && $page.url.searchParams.get('grid') === '1';

	onMount(() => {
		const updateTime = () => {
			const now = new Date();
			currentTime = now.toLocaleTimeString('cs-CZ', {
				hour: 'numeric',
				minute: '2-digit',
				second: '2-digit',
				hour12: false
			});
		};

		updateTime();
		const interval = setInterval(updateTime, 1000);

		// Unattended signage: keep the panel awake (no remote ever wakes it).
		const stopAwake = keepAwake();

		return () => {
			clearInterval(interval);
			stopAwake();
		};
	});
</script>

<!--
	Rotation wrapper: TV outputs 1920x1080 landscape, but is physically
	mounted in portrait. We create a 1080x1920 container and rotate it
	90° to fill the landscape viewport correctly for vertical viewing.

	If the TV is mounted the other way, change rotate(90deg) to rotate(-90deg).
-->
<div class="tv-rotation-wrapper">
	{#if displayActive && liveDoc}
		<!-- A published canvas design is live on this screen: render it full-bleed
		     in place of the section page. Standby (displayActive=false) still wins. -->
		<div class="tv-canvas-fill" class:tv-grid-debug={gridDebug}>
			<TvLiveCanvas doc={liveDoc} />
		</div>
	{:else}
		<div
			class="tv-portrait-page"
			class:tv-grid-debug={gridDebug}
			style:--color-bg={$activeSeason?.skin?.palette?.bg || undefined}
			style:--color-surface={$activeSeason?.skin?.palette?.surface || undefined}
			style:--color-accent={$activeSeason?.skin?.palette?.accent || holiday?.accentColor || undefined}
			style:--color-text={$activeSeason?.skin?.palette?.text || undefined}
			style:--color-muted={$activeSeason?.skin?.palette?.muted || undefined}
			style:--color-price={$activeSeason?.skin?.palette?.price || undefined}
		>
			{#if displayActive}
				<TvPortraitHeader
					{currentTime}
					holidayEmoji={holiday?.emoji ?? ''}
					greeting={$activeSeason?.skin?.greeting ?? ''}
				/>
				<SeasonDecor decor={$activeSeason?.skin?.decor ?? 'none'} />
				<main class="tv-portrait-content">
					<slot />
				</main>
				<TvPortraitFooter />
			{:else}
				<div class="tv-standby">
					<img src="/images/fulala-logo.jpg" alt="Fulala" class="tv-standby-logo" />
					<div class="tv-standby-name">FULALA.CZ</div>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	:global(html), :global(body) {
		overflow: hidden !important;
		margin: 0;
		padding: 0;
		/* Signage hardening: no pointer, no text selection, no rubber-band scroll
		   or pinch-zoom from a Magic Remote / stray touch — the panel is display-only. */
		cursor: none;
		user-select: none;
		-webkit-user-select: none;
		overscroll-behavior: none;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
	}

	/* Keep the cursor hidden everywhere inside the rotated signage surface. */
	.tv-rotation-wrapper, .tv-rotation-wrapper :global(*) {
		cursor: none;
	}

	.tv-rotation-wrapper {
		position: fixed;
		/* Portrait dimensions: width=viewport height, height=viewport width */
		width: 100vh;
		height: 100vw;
		/* Center in viewport, then rotate */
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%) rotate(90deg);
		overflow: hidden;
	}

	/* Full-bleed canvas surface: fills the 1080×1920 rotation wrapper exactly,
	   so CanvasRenderer's fixed design-px frame lands 1:1 on the real TV (no
	   page padding — the design owns the whole page). */
	.tv-canvas-fill {
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	.tv-portrait-page {
		width: 100%;
		height: 100%;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		padding: var(--tv-page-pad-y, 28px) var(--tv-page-pad-x, 40px);
		background: var(--color-bg, #FFFFFF);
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
		color: var(--color-text-muted, #6B6B6B);
		letter-spacing: 0.06em;
	}

	/* ?grid=1 debug overlay: rulers for the page-padding edge, header/footer
	   bounds, and per-item bands — see the `gridDebug` reactive above. */
	.tv-grid-debug {
		outline: 2px dashed magenta;
		outline-offset: -1px;
	}

	.tv-grid-debug :global(header.tv-header),
	.tv-grid-debug :global(footer.tv-footer) {
		outline: 2px dashed cyan;
		outline-offset: -1px;
	}

	.tv-grid-debug :global(.tv-item),
	.tv-grid-debug :global(.tv-info-section) {
		outline: 1px dashed yellow;
		outline-offset: -1px;
	}
</style>
