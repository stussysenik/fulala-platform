<script lang="ts">
	import LockedMenuPage from '$lib/components/locked/LockedMenuPage.svelte';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../convex/_generated/api';
	import { activeHolidays } from '$lib/domain/holidays';
	import CanvasRenderer from '$lib/canvas/components/CanvasRenderer.svelte';
	import { menuDataFromFullMenu } from '$lib/canvas/convex-data';
	import { demoData } from '$lib/canvas/fixtures';
	import type { CanvasDoc } from '$lib/canvas/document';

	let currentTime = '';

	// Scale factor that fits the fixed 1080×1920 design canvas into whatever
	// viewport we're actually in. Set on mount + resize (see onMount below).
	let tvScale = 1;

	// Display master switch (admin "Display on" toggle). When a screen is
	// switched off in /admin/displays it shows a calm branded standby instead
	// of menu content — the TV stays on the same URL, no remote needed.
	const pageSettingsQuery = browser ? useQuery(api.settings.getPageSettings) : null;
	$: slug = $page.url.pathname.replace(/^\//, '');
	$: displayActive = ($pageSettingsQuery?.[slug] as { isActive?: boolean } | undefined)?.isActive ?? true;

	// Holiday decor: only when the owner explicitly enabled this holiday in
	// the dashboard (holiday-prefs memory). Decoration is deliberately tiny —
	// the holiday emoji in the header and one accent-color swap.
	const holidayPrefsQuery = browser ? useQuery(api.settings.getHolidayPrefs, {}) : null;
	$: holiday =
		activeHolidays(new Date()).find((h) => ($holidayPrefsQuery ?? {})[h.key] === 'enabled') ??
		null;

	// Live canvas design for this screen, if one is published + toggled live in
	// /admin/canvas. When present it renders in place of the page's section
	// content (the slot); when absent every screen renders exactly as before.
	// Indexed by slug, same idiom as page-settings above — no reactive-arg query.
	const liveDocsQuery = browser ? useQuery(api.displayChannels.getLiveDocs, {}) : null;
	$: liveDoc = ($liveDocsQuery?.[slug] as CanvasDoc | undefined) ?? null;

	// Menu data for the canvas renderer (same source the TVs read). Only fetched
	// when a live design exists; falls back to the static fixture before it loads.
	const fullMenuQuery = browser ? useQuery(api.menu.getFullMenu) : null;
	$: menuData = $fullMenuQuery ? menuDataFromFullMenu($fullMenuQuery as any) : demoData;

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

		// Fit the fixed 1080×1920 design canvas to the viewport. The TV outputs
		// 1920×1080 → scale 1 (production unchanged); any other window (dev
		// browser, laptop, phone) scales down proportionally and letterboxes
		// rather than overflowing. Recompute on resize.
		const fit = () => {
			tvScale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
		};
		fit();
		window.addEventListener('resize', fit);

		return () => {
			clearInterval(interval);
			window.removeEventListener('resize', fit);
		};
	});
</script>

<!--
	Rotation wrapper: TV outputs 1920x1080 landscape, but is physically
	mounted in portrait. We create a 1080x1920 container and rotate it
	90° to fill the landscape viewport correctly for vertical viewing.

	If the TV is mounted the other way, change rotate(90deg) to rotate(-90deg).
-->
<div class="tv-rotation-wrapper" style:--tv-scale={tvScale}>
	<LockedMenuPage
		{currentTime}
		{displayActive}
		holidayEmoji={holiday?.emoji ?? ''}
		accentColor={holiday?.accentColor || undefined}
	>
		{#if liveDoc}
			<CanvasRenderer doc={liveDoc} data={menuData} guides={false} />
		{:else}
			<slot />
		{/if}
	</LockedMenuPage>
</div>

<style>
	:global(html), :global(body) {
		overflow: hidden !important;
		margin: 0;
		padding: 0;
		/* Letterbox bars around the scaled portrait canvas */
		background: #000;
	}

	.tv-rotation-wrapper {
		position: fixed;
		/* Fixed design canvas: authored at 1080×1920 (portrait). Every token in
		   tv-portrait.css is sized against this. */
		width: 1080px;
		height: 1920px;
		/* Center, rotate 90° (landscape TV mounted portrait), then scale to fit
		   the actual viewport. --tv-scale is computed in JS; 1 on the real TV. */
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%) rotate(90deg) scale(var(--tv-scale, 1));
		transform-origin: center center;
		overflow: hidden;
	}
</style>
