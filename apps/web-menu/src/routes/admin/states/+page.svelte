<script lang="ts">
	/**
	 * /admin/states — the restaurant as a timeline of immutable states.
	 *
	 * Every day the cron writes a full menu snapshot (archive.createDailySnapshot);
	 * every publish appends an immutable composition version. This page turns
	 * those into a browsable archive: pick a day on the calendar (or a week, or a
	 * published version) and see exactly what the menu looked like, rendered
	 * through the SAME locked page the TVs use — so a past state looks like the
	 * real thing, contained, never cropped. Step day-to-day to watch the menu
	 * evolve.
	 *
	 * Snapshots are immutable, so we read them with one-shot client.query() via
	 * the Convex singleton (no live subscription needed).
	 */
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { getConvexClient } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import LockedMenuPage from '$lib/components/locked/LockedMenuPage.svelte';
	import PreviewStage from '$lib/components/locked/PreviewStage.svelte';
	import CanvasRenderer from '$lib/canvas/components/CanvasRenderer.svelte';
	import { menuDataFromFullMenu } from '$lib/canvas/convex-data';
	import { demoData } from '$lib/canvas/fixtures';
	import type { MenuDataSource } from '$lib/canvas/data';
	import type { CanvasDoc } from '$lib/canvas/document';
	import type { Doc } from '../../../../convex/_generated/dataModel';

	type Source = 'daily' | 'weekly' | 'published' | 'canvas';
	type CatBlock = { category: Doc<'categories'>; items: Doc<'menuItems'>[] };

	let source: Source = 'daily';

	// --- Daily ----------------------------------------------------------------
	let dates: string[] = []; // YYYY-MM-DD, newest first
	let selectedDate = '';
	let snapshotBlocks: CatBlock[] | null = null;
	let loading = false;
	let monthCursor = ''; // 'YYYY-MM' the calendar grid is showing

	// --- Published ------------------------------------------------------------
	const SLUGS = ['tv-noodles', 'tv-dumplings', 'tv-info'];
	let selectedSlug = 'tv-noodles';
	let versions: Array<{ version: number; publishedAt: number; note?: string; settings: any }> = [];
	let selectedVersionSections: any[] | null = null;

	// --- Canvas designs (kind="canvas" versions across all designs) -----------
	let canvasVersions: Array<{ _id: string; slug: string; version: number; publishedAt: number; note?: string; settings: CanvasDoc }> = [];
	let selectedCanvasDoc: CanvasDoc | null = null;
	let menuData: MenuDataSource = demoData;

	const dateSet = () => new Set(dates);

	function adapt(snap: { categories?: Doc<'categories'>[]; menuItems?: Doc<'menuItems'>[] } | undefined): CatBlock[] {
		if (!snap) return [];
		const cats = [...(snap.categories ?? [])]
			.filter((c) => c.isActive)
			.sort((a, b) => a.sortOrder - b.sortOrder);
		return cats
			.map((category) => ({
				category,
				items: (snap.menuItems ?? [])
					.filter((i) => i.categoryId === category._id)
					.sort((a, b) => a.sortOrder - b.sortOrder)
			}))
			.filter((b) => b.items.length > 0);
	}

	async function selectDate(date: string) {
		selectedDate = date;
		monthCursor = date.slice(0, 7);
		loading = true;
		snapshotBlocks = null;
		const res = await getConvexClient().query(api.archive.getDailySnapshot, { date });
		if (date !== selectedDate) return; // a newer click won
		snapshotBlocks = adapt((res as any)?.snapshot);
		loading = false;
	}

	async function loadVersions(slug: string) {
		selectedSlug = slug;
		selectedVersionSections = null;
		versions = (await getConvexClient().query(api.displaySections.getVersions, { slug })) as any;
	}

	async function loadCanvasVersions() {
		canvasVersions = (await getConvexClient().query(api.canvasDocs.getAllVersions, {})) as any;
	}
	function selectCanvasVersion(v: { settings: CanvasDoc }) {
		selectedCanvasDoc = v.settings;
	}

	onMount(() => {
		if (!browser) return;
		(async () => {
			dates = (await getConvexClient().query(api.archive.getSnapshotDates, {})) as string[];
			if (dates.length) await selectDate(dates[0]);
			await loadVersions(selectedSlug);
			await loadCanvasVersions();
			try {
				const full = await getConvexClient().query(api.menu.getFullMenu, {});
				if (full) menuData = menuDataFromFullMenu(full as any);
			} catch {
				/* offline — demo data */
			}
		})();
	});

	// --- Day stepping (progressions) -----------------------------------------
	$: sortedAsc = [...dates].sort();
	function step(delta: number) {
		const i = sortedAsc.indexOf(selectedDate);
		const j = i + delta;
		if (j >= 0 && j < sortedAsc.length) selectDate(sortedAsc[j]);
	}

	// --- Calendar grid --------------------------------------------------------
	function ymd(y: number, m: number, d: number) {
		return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
	}
	$: cur = monthCursor || (dates[0] ?? '').slice(0, 7);
	$: [curY, curM] = cur ? cur.split('-').map(Number) : [0, 1];
	$: grid = (() => {
		if (!curY) return [] as Array<{ date: string; day: number; inMonth: boolean; has: boolean }>;
		const y = curY,
			m = curM - 1;
		const first = new Date(Date.UTC(y, m, 1));
		const startDow = (first.getUTCDay() + 6) % 7; // Mon=0
		const set = dateSet();
		const cells: Array<{ date: string; day: number; inMonth: boolean; has: boolean }> = [];
		for (let i = 0; i < 42; i++) {
			const d = new Date(Date.UTC(y, m, 1 - startDow + i));
			const date = ymd(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
			cells.push({ date, day: d.getUTCDate(), inMonth: d.getUTCMonth() === m, has: set.has(date) });
		}
		return cells;
	})();
	function shiftMonth(delta: number) {
		let y = curY,
			m = curM - 1 + delta;
		while (m < 0) { m += 12; y--; }
		while (m > 11) { m -= 12; y++; }
		monthCursor = `${y}-${String(m + 1).padStart(2, '0')}`;
	}
	$: monthLabel = curY
		? new Date(Date.UTC(curY, curM - 1, 1)).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
		: '';

	// --- Weekly (ISO week grouping) ------------------------------------------
	function isoWeek(dateStr: string): { year: number; week: number; key: string } {
		const d = new Date(dateStr + 'T00:00:00Z');
		const day = (d.getUTCDay() + 6) % 7;
		d.setUTCDate(d.getUTCDate() - day + 3); // nearest Thursday
		const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
		const fday = (firstThu.getUTCDay() + 6) % 7;
		firstThu.setUTCDate(firstThu.getUTCDate() - fday + 3);
		const week = 1 + Math.round((d.getTime() - firstThu.getTime()) / (7 * 864e5));
		return { year: d.getUTCFullYear(), week, key: `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}` };
	}
	$: weeks = (() => {
		const map = new Map<string, { key: string; label: string; latest: string; count: number }>();
		for (const date of sortedAsc) {
			const { key, week, year } = isoWeek(date);
			const e = map.get(key);
			if (e) {
				e.count++;
				if (date > e.latest) e.latest = date;
			} else {
				map.set(key, { key, label: `Week ${week} · ${year}`, latest: date, count: 1 });
			}
		}
		return [...map.values()].sort((a, b) => (a.latest < b.latest ? 1 : -1));
	})();

	function selectVersion(v: { settings: any }) {
		selectedVersionSections = v.settings?.sections ?? [];
	}

	$: showSections = source === 'published' ? selectedVersionSections : null;
	$: showCategories = source === 'published' ? null : snapshotBlocks;
</script>

<svelte:head><title>Restaurant States — Fulala Admin</title></svelte:head>

<div class="states">
	<header class="head">
		<div>
			<h1>Restaurant States</h1>
			<p class="sub">Every day a saved state. Browse the menu's progression over time — rendered exactly as the screens showed it.</p>
		</div>
		<div class="seg" role="group" aria-label="State source">
			<button class:on={source === 'daily'} on:click={() => (source = 'daily')}>Daily</button>
			<button class:on={source === 'weekly'} on:click={() => (source = 'weekly')}>Weekly</button>
			<button class:on={source === 'published'} on:click={() => (source = 'published')}>Published</button>
			<button class:on={source === 'canvas'} on:click={() => (source = 'canvas')}>Canvas</button>
		</div>
	</header>

	<div class="body">
		<aside class="panel">
			{#if source === 'daily'}
				<div class="cal-head">
					<button class="nav" on:click={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
					<span class="cal-month">{monthLabel}</span>
					<button class="nav" on:click={() => shiftMonth(1)} aria-label="Next month">›</button>
				</div>
				<div class="dow">
					{#each ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as d}<span>{d}</span>{/each}
				</div>
				<div class="cal-grid">
					{#each grid as cell}
						<button
							class="cell"
							class:other={!cell.inMonth}
							class:has={cell.has}
							class:sel={cell.date === selectedDate}
							disabled={!cell.has}
							on:click={() => selectDate(cell.date)}
						>{cell.day}</button>
					{/each}
				</div>
				<div class="stepper">
					<button on:click={() => step(-1)} disabled={sortedAsc.indexOf(selectedDate) <= 0}>← Prev day</button>
					<span class="cur-date">{selectedDate || '—'}</span>
					<button on:click={() => step(1)} disabled={sortedAsc.indexOf(selectedDate) >= sortedAsc.length - 1}>Next day →</button>
				</div>
				<p class="hint">{dates.length} saved daily states</p>
			{:else if source === 'weekly'}
				<div class="list">
					{#each weeks as w}
						<button class="row" class:sel={selectedDate === w.latest} on:click={() => selectDate(w.latest)}>
							<span class="row-main">{w.label}</span>
							<span class="row-meta">{w.count} day{w.count === 1 ? '' : 's'} · {w.latest}</span>
						</button>
					{/each}
				</div>
			{:else if source === 'published'}
				<div class="slug-seg">
					{#each SLUGS as s}
						<button class:on={selectedSlug === s} on:click={() => loadVersions(s)}>{s.replace('tv-', '')}</button>
					{/each}
				</div>
				<div class="list">
					{#each versions as v}
						<button class="row" class:sel={selectedVersionSections === v.settings?.sections} on:click={() => selectVersion(v)}>
							<span class="row-main">v{v.version}{v.note ? ` · ${v.note}` : ''}</span>
							<span class="row-meta">{new Date(v.publishedAt).toLocaleDateString('en-US', { timeZone: 'UTC' })}</span>
						</button>
					{:else}
						<p class="empty">No published versions for <code>{selectedSlug}</code> yet. Publish from the Displays composer and it will appear here as an immutable asset.</p>
					{/each}
				</div>
			{:else}
				<div class="list">
					{#each canvasVersions as v}
						<button class="row" class:sel={selectedCanvasDoc === v.settings} on:click={() => selectCanvasVersion(v)}>
							<span class="row-main">{v.settings?.name ?? v.slug} · v{v.version}</span>
							<span class="row-meta">{v.slug} · {new Date(v.publishedAt).toLocaleDateString('en-US', { timeZone: 'UTC' })}</span>
						</button>
					{:else}
						<p class="empty">No published canvas designs yet. Publish one from <code>/admin/canvas</code> and every version appears here.</p>
					{/each}
				</div>
			{/if}
		</aside>

		<section class="stage-wrap">
			{#if loading}
				<div class="loading">Loading state…</div>
			{:else if source === 'canvas'}
				{#if selectedCanvasDoc}
					<PreviewStage width={1080} height={1920}>
						<LockedMenuPage>
							<CanvasRenderer doc={selectedCanvasDoc} data={menuData} guides={false} />
						</LockedMenuPage>
					</PreviewStage>
				{:else}
					<div class="loading">Pick a canvas version.</div>
				{/if}
			{:else if showSections || (showCategories && showCategories.length)}
				<PreviewStage width={1080} height={1920}>
					<LockedMenuPage
						sections={showSections}
						categories={showCategories}
						showImages={true}
						showChinese={true}
						showAllergens={true}
					/>
				</PreviewStage>
			{:else}
				<div class="loading">{source === 'published' ? 'Pick a published version.' : 'No menu state for this selection.'}</div>
			{/if}
		</section>
	</div>
</div>

<style>
	.states {
		display: flex;
		flex-direction: column;
		height: calc(100vh - var(--space-5) * 2);
		min-height: 0;
		font-family: 'Inter', system-ui, sans-serif;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 16px;
		flex-shrink: 0;
	}
	.head h1 {
		margin: 0;
		font-size: 1.5rem;
		color: var(--color-text, #1c1b19);
	}
	.sub {
		margin: 4px 0 0;
		color: var(--color-text-muted, #6b6b6b);
		font-size: 0.875rem;
		max-width: 60ch;
	}
	.seg, .slug-seg {
		display: inline-flex;
		border: 1px solid var(--color-border, #d9d5ca);
		border-radius: 8px;
		overflow: hidden;
		flex-shrink: 0;
	}
	.seg button, .slug-seg button {
		border: none;
		background: var(--color-surface, #fff);
		color: var(--color-text-muted, #6b6b6b);
		padding: 7px 16px;
		font: 600 12px 'Inter', sans-serif;
		cursor: pointer;
		text-transform: capitalize;
	}
	.seg button.on, .slug-seg button.on {
		background: var(--color-accent, #c8412b);
		color: #fff;
	}
	.slug-seg {
		margin-bottom: 12px;
	}

	.body {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 300px 1fr;
		gap: 16px;
		margin-top: 16px;
	}
	.panel {
		border: 1px solid var(--color-border, #e7e4db);
		border-radius: 12px;
		padding: 14px;
		background: var(--color-surface, #fff);
		overflow: auto;
	}

	.cal-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
	}
	.cal-month {
		font-weight: 600;
		font-size: 0.95rem;
		color: var(--color-text, #1c1b19);
	}
	.nav {
		border: 1px solid var(--color-border, #d9d5ca);
		background: var(--color-surface, #fff);
		border-radius: 6px;
		width: 28px;
		height: 28px;
		cursor: pointer;
		font-size: 16px;
		line-height: 1;
		color: var(--color-text, #1c1b19);
	}
	.dow {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 4px;
		margin-bottom: 4px;
	}
	.dow span {
		text-align: center;
		font: 600 10px 'DM Mono', monospace;
		color: var(--color-text-muted, #b6b1a6);
	}
	.cal-grid {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 4px;
	}
	.cell {
		aspect-ratio: 1;
		border: 1px solid transparent;
		border-radius: 7px;
		background: transparent;
		color: var(--color-text-muted, #b6b1a6);
		font: 500 12px 'Inter', sans-serif;
		cursor: default;
	}
	.cell.other {
		opacity: 0.35;
	}
	.cell.has {
		background: var(--color-bg, #f7ece9);
		color: var(--color-text, #1c1b19);
		cursor: pointer;
		border-color: var(--color-border, #e7e4db);
	}
	.cell.has:hover {
		border-color: var(--color-accent, #c8412b);
	}
	.cell.sel {
		background: var(--color-accent, #c8412b);
		color: #fff;
		border-color: var(--color-accent, #c8412b);
	}
	.stepper {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-top: 14px;
	}
	.stepper button {
		border: 1px solid var(--color-border, #d9d5ca);
		background: var(--color-surface, #fff);
		border-radius: 6px;
		padding: 5px 8px;
		font: 500 11px 'Inter', sans-serif;
		cursor: pointer;
		color: var(--color-text, #1c1b19);
	}
	.stepper button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.cur-date {
		font: 600 12px 'DM Mono', monospace;
		color: var(--color-text, #1c1b19);
	}
	.hint, .empty {
		margin-top: 12px;
		font-size: 0.8rem;
		color: var(--color-text-muted, #b6b1a6);
	}
	.empty code {
		font-family: 'DM Mono', monospace;
	}

	.list {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.row {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		border: 1px solid var(--color-border, #e7e4db);
		border-radius: 8px;
		padding: 8px 10px;
		background: var(--color-surface, #fff);
		cursor: pointer;
		text-align: left;
	}
	.row:hover {
		border-color: var(--color-accent, #c8412b);
	}
	.row.sel {
		background: var(--color-bg, #f7ece9);
		border-color: var(--color-accent, #c8412b);
	}
	.row-main {
		font: 600 13px 'Inter', sans-serif;
		color: var(--color-text, #1c1b19);
	}
	.row-meta {
		font: 500 11px 'DM Mono', monospace;
		color: var(--color-text-muted, #b6b1a6);
	}

	.stage-wrap {
		min-width: 0;
		min-height: 0;
		border-radius: 12px;
		overflow: hidden;
		border: 1px solid var(--color-border, #e7e4db);
	}
	.loading {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		color: #cfcabf;
		background: #1c1b19;
		font: 500 14px 'Inter', sans-serif;
	}
</style>
