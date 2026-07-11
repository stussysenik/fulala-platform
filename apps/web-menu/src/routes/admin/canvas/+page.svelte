<script lang="ts">
	/**
	 * Canvas design library + editor. Pick a screen, stage several designs, edit
	 * one in the full CanvasEditor, publish it, and toggle which design is LIVE.
	 *
	 * "Live" (which design plays) is the display-channels control — deliberately
	 * separate from the standby on/off switch (admin/displays → page-settings).
	 * Persistence goes through ConvexDocStore so the editor stays backend-agnostic.
	 */
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { getConvexClient } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import type { Id } from '../../../../convex/_generated/dataModel';
	import CanvasEditor from '$lib/canvas/components/CanvasEditor.svelte';
	import { ConvexDocStore } from '$lib/canvas/convex-doc-store';
	import { defaultDoc, fromSectionConfig, type CanvasDoc } from '$lib/canvas/document';
	import { menuDataFromFullMenu } from '$lib/canvas/convex-data';
	import { demoData } from '$lib/canvas/fixtures';
	import type { MenuDataSource } from '$lib/canvas/data';
	import { DEFAULT_SECTION_CONFIGS } from '$lib/domain/sectionConfig';

	// The three screens that have TV routes today; channels may add more.
	const KNOWN_SCREENS = ['tv-noodles', 'tv-dumplings', 'tv-info'];

	interface ScreenChannel {
		liveDocId: string | null;
		designIds: string[];
		activateAt?: number;
	}

	let store: ConvexDocStore | null = null;
	let data: MenuDataSource = demoData;

	let channels: Record<string, ScreenChannel> = {};
	let docs: { published: Record<string, CanvasDoc>; drafts: Record<string, CanvasDoc> } = {
		published: {},
		drafts: {},
	};
	let selectedScreen: string | null = null;

	// Editing state — when set, the full editor takes over the page.
	let editingId: string | null = null;
	let editingDoc: CanvasDoc | null = null;
	let saveLabel = 'Up to date';
	let loading = true;

	$: screens = Array.from(new Set([...KNOWN_SCREENS, ...Object.keys(channels)])).sort();
	$: channel = selectedScreen ? channels[selectedScreen] : undefined;
	$: docName = (id: string) => docs.drafts[id]?.name ?? docs.published[id]?.name ?? id;

	async function refresh() {
		const client = getConvexClient();
		channels = (await client.query(api.displayChannels.getChannels, {})) as typeof channels;
		docs = (await client.query(api.canvasDocs.getAllDocs, {})) as typeof docs;
	}

	onMount(async () => {
		if (!browser) return;
		store = new ConvexDocStore(getConvexClient());
		try {
			const full = await getConvexClient().query(api.menu.getFullMenu, {});
			if (full) data = menuDataFromFullMenu(full as any);
		} catch {
			/* offline / not seeded — fall back to demo data */
		}
		await refresh();
		loading = false;
	});

	function selectScreen(screen: string) {
		selectedScreen = screen;
	}

	// A readable, collision-free design id scoped to its screen.
	function nextDocId(screen: string): string {
		const taken = new Set([...Object.keys(docs.drafts), ...Object.keys(docs.published)]);
		let n = (channels[screen]?.designIds.length ?? 0) + 1;
		let id = `${screen}-design-${n}`;
		while (taken.has(id)) {
			n += 1;
			id = `${screen}-design-${n}`;
		}
		return id;
	}

	async function openEditor(docId: string) {
		if (!store) return;
		editingId = docId;
		editingDoc = (await store.loadDraft(docId)) ?? defaultDoc(docId);
		saveLabel = 'Up to date';
	}

	async function newDesign(screen: string | null) {
		if (!store || !screen) return;
		const name = browser ? window.prompt('Name this design', `${screen} design`) : null;
		if (name === null) return;
		const docId = nextDocId(screen);
		const doc: CanvasDoc = { ...defaultDoc(docId), name: name || docId };
		await store.saveDraft(docId, doc);
		await getConvexClient().mutation(api.displayChannels.addDesignToScreen, { screenSlug: screen, docId });
		await refresh();
		await openEditor(docId);
	}

	// Seed a new design from what the screen shows today (section config / default).
	async function importCurrent(screen: string | null) {
		if (!store || !screen) return;
		const published = (await getConvexClient().query(api.displaySections.getPublishedConfig, {
			slug: screen,
		})) as any;
		const config = published ?? (DEFAULT_SECTION_CONFIGS as any)[screen];
		if (!config) {
			if (browser) window.alert(`No current content found for ${screen}.`);
			return;
		}
		const docId = nextDocId(screen);
		const doc = { ...fromSectionConfig(config, docId), name: `${screen} (imported)` };
		await store.saveDraft(docId, doc);
		await getConvexClient().mutation(api.displayChannels.addDesignToScreen, { screenSlug: screen, docId });
		await refresh();
		await openEditor(docId);
	}

	async function newScreen() {
		const slug = browser ? window.prompt('New screen slug (e.g. tv-specials)') : null;
		if (!slug) return;
		await getConvexClient().mutation(api.displayChannels.createScreen, { screenSlug: slug });
		await refresh();
		selectedScreen = slug;
	}

	async function setLive(screen: string | null, docId: string | null) {
		if (!screen) return;
		await getConvexClient().mutation(api.displayChannels.setLiveDoc, { screenSlug: screen, docId });
		await refresh();
	}

	// --- Editor callbacks ------------------------------------------------------
	async function onSave(d: CanvasDoc) {
		if (!store || !editingId) return;
		await store.saveDraft(editingId, d);
		saveLabel = 'Draft saved';
		await refresh();
	}
	async function onPublish(d: CanvasDoc) {
		if (!store || !editingId) return;
		await store.saveDraft(editingId, d);
		const { version } = await store.publish(editingId);
		// Make sure the design is registered under its screen.
		if (selectedScreen) {
			await getConvexClient().mutation(api.displayChannels.addDesignToScreen, {
				screenSlug: selectedScreen,
				docId: editingId,
			});
		}
		saveLabel = `Published v${version}`;
		await refresh();
	}
	async function onEditMenuItem(menuItemId: string, patch: Record<string, unknown>) {
		await getConvexClient().mutation(api.menu.updateMenuItem, {
			id: menuItemId as Id<'menuItems'>,
			...patch,
		});
		saveLabel = 'Menu item updated';
	}

	function closeEditor() {
		editingId = null;
		editingDoc = null;
	}
</script>

<svelte:head><title>Canvas — Admin</title></svelte:head>

{#if editingId && editingDoc}
	<div class="editor-host">
		<div class="editor-bar">
			<button class="back" on:click={closeEditor}>← Designs</button>
			<span class="editing-name">{editingDoc.name}</span>
			{#if selectedScreen && channels[selectedScreen]?.liveDocId === editingId}
				<span class="live-pill">LIVE on {selectedScreen}</span>
			{/if}
		</div>
		<div class="editor-frame">
			<CanvasEditor bind:doc={editingDoc} {data} {onSave} {onPublish} {onEditMenuItem} {saveLabel} />
		</div>
	</div>
{:else}
	<div class="page">
		<header class="head">
			<div>
				<h1>Canvas designs</h1>
				<p class="sub">Stage designs per screen and choose which one is live. The standby on/off switch lives in <a href="/admin/displays">Displays</a>.</p>
			</div>
			<button class="primary" on:click={newScreen}>+ New screen</button>
		</header>

		{#if loading}
			<p class="muted">Loading…</p>
		{:else}
			<div class="layout">
				<aside class="screens">
					{#each screens as s}
						<button class="screen-item" class:active={selectedScreen === s} on:click={() => selectScreen(s)}>
							<span class="screen-name">{s}</span>
							{#if channels[s]?.liveDocId}
								<span class="dot-live" title="Has a live design"></span>
							{/if}
						</button>
					{/each}
				</aside>

				<section class="designs">
					{#if !selectedScreen}
						<p class="muted">Pick a screen to see its designs.</p>
					{:else}
						<div class="designs-head">
							<h2>{selectedScreen}</h2>
							<div class="actions">
								<button on:click={() => newDesign(selectedScreen)}>+ New design</button>
								<button on:click={() => importCurrent(selectedScreen)}>Import current content</button>
							</div>
						</div>

						{#if !channel || channel.designIds.length === 0}
							<p class="muted">No designs yet. Create one, or import what this screen shows today.</p>
						{:else}
							<ul class="design-list">
								{#each channel.designIds as id}
									{@const isLive = channel.liveDocId === id}
									<li class="design" class:live={isLive}>
										<div class="design-info">
											<span class="design-name">{docName(id)}</span>
											<span class="design-id">{id}{docs.published[id] ? '' : ' · unpublished'}</span>
										</div>
										<div class="design-actions">
											<button on:click={() => openEditor(id)}>Edit</button>
											{#if isLive}
												<button class="live" on:click={() => setLive(selectedScreen, null)}>● Live — turn off</button>
											{:else}
												<button class="ghost" on:click={() => setLive(selectedScreen, id)}>Set live</button>
											{/if}
										</div>
									</li>
								{/each}
							</ul>
						{/if}
					{/if}
				</section>
			</div>
		{/if}
	</div>
{/if}

<style>
	.page { max-width: 1000px; }
	.head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 20px; }
	h1 { margin: 0 0 4px; font-size: 1.5rem; }
	.sub { margin: 0; color: var(--text-muted, #777); font-size: 0.875rem; }
	.muted { color: var(--text-muted, #888); }
	.primary { background: var(--accent, #2563eb); color: #fff; border: none; border-radius: 8px; padding: 8px 14px; font-weight: 600; cursor: pointer; }

	.layout { display: grid; grid-template-columns: 220px 1fr; gap: 20px; }
	.screens { display: flex; flex-direction: column; gap: 4px; }
	.screen-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; border: 1px solid var(--border, #e5e5e5); border-radius: 8px; background: #fff; cursor: pointer; text-align: left; }
	.screen-item.active { border-color: var(--accent, #2563eb); box-shadow: inset 0 0 0 1px var(--accent, #2563eb); }
	.screen-name { font-weight: 500; }
	.dot-live { width: 8px; height: 8px; border-radius: 50%; background: #16a34a; }

	.designs-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
	.designs-head h2 { margin: 0; font-size: 1.1rem; }
	.actions { display: flex; gap: 8px; }
	.actions button, .design-actions button { border: 1px solid var(--border, #d9d9d9); background: #fff; border-radius: 7px; padding: 6px 12px; font-size: 0.85rem; cursor: pointer; }
	.design-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
	.design { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; border: 1px solid var(--border, #e5e5e5); border-radius: 10px; background: #fff; }
	.design.live { border-color: #16a34a; box-shadow: inset 0 0 0 1px #16a34a; }
	.design-info { display: flex; flex-direction: column; gap: 2px; }
	.design-name { font-weight: 600; }
	.design-id { font-size: 0.75rem; color: var(--text-muted, #999); font-family: ui-monospace, monospace; }
	.design-actions { display: flex; gap: 8px; }
	.design-actions .live { border-color: #16a34a; color: #16a34a; font-weight: 600; }

	/* Editor takes the full viewport. */
	.editor-host { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; background: #fff; }
	.editor-bar { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-bottom: 1px solid #e5e5e5; }
	.back { border: 1px solid #d9d9d9; background: #fff; border-radius: 7px; padding: 6px 12px; cursor: pointer; }
	.editing-name { font-weight: 600; }
	.live-pill { font-size: 0.7rem; font-weight: 700; color: #16a34a; background: rgba(22,163,74,0.1); padding: 3px 8px; border-radius: 6px; letter-spacing: 0.04em; }
	.editor-frame { flex: 1; min-height: 0; }
</style>
