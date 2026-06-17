<!--
  /menu-items — the management surface for menu.fulala.cz.

  Stage 1 (this view): every menu item, grouped by category, with live thumbnails.
  Stage 2 (wired here): manage state — toggle availability, edit text/price, add
  items. Every change flows through the provenance log, so the History panel
  shows the full timeline and can restore any past version.

  Anything not yet fully proven (image upload, options editing) is marked with a
  WIP badge rather than hidden, so it's clear what is production-ready.
-->
<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '$canonical/_generated/api';
	import type { Doc, Id } from '$canonical/_generated/dataModel';
	import { displayName, secondaryName, menuItemReadiness } from '$lib/domain/menuItem';
	import WipBadge from '$lib/components/WipBadge.svelte';
	import MenuItemHistory from '$lib/components/admin/MenuItemHistory.svelte';

	type Category = Doc<'categories'> & { items: (Doc<'menuItems'> & { imageUrl: string | null })[] };

	const fullMenuQuery = browser ? useQuery(api.menu.getFullMenu, {}) : null;
	$: categories = ($fullMenuQuery ?? []) as Category[];
	$: loading = $fullMenuQuery === undefined;
	$: totalItems = categories.reduce((n, c) => n + c.items.length, 0);

	const toggleAvail = browser ? useMutation(api.menuAdmin.toggleAvailability) : null;
	const updateItem = browser ? useMutation(api.menuAdmin.updateMenuItem) : null;
	const createItem = browser ? useMutation(api.menuAdmin.createMenuItem) : null;

	// ── UI state ──
	let historyItem: { id: Id<'menuItems'>; name: string } | null = null;
	let editing: (Doc<'menuItems'> & { imageUrl?: string | null }) | null = null;
	let showNew = false;
	let busyId: string | null = null;

	let status: { tone: 'success' | 'error' | 'working'; msg: string } | null = null;
	let statusTimer: ReturnType<typeof setTimeout> | null = null;
	function flash(tone: 'success' | 'error' | 'working', msg: string, hold = 2600) {
		status = { tone, msg };
		if (statusTimer) clearTimeout(statusTimer);
		if (tone !== 'working') statusTimer = setTimeout(() => (status = null), hold);
	}

	const toKc = (haler: number) => (haler / 100).toFixed(0);
	const fromKc = (kc: number) => Math.round(kc * 100);

	// Edit form model (prices shown/edited in Kč).
	let form = { name: '', nameLocal: '', nameChinese: '', description: '', priceKc: 0, sortOrder: 0 };

	function openEdit(item: Doc<'menuItems'>) {
		editing = item;
		form = {
			name: item.name ?? '',
			nameLocal: item.nameLocal ?? '',
			nameChinese: item.nameChinese ?? '',
			description: item.description ?? '',
			priceKc: Number(toKc(item.price ?? 0)),
			sortOrder: item.sortOrder ?? 0,
		};
	}

	async function saveEdit() {
		if (!editing || !updateItem) return;
		flash('working', 'Saving…');
		try {
			await updateItem({
				id: editing._id,
				name: form.name,
				nameLocal: form.nameLocal || undefined,
				nameChinese: form.nameChinese || undefined,
				description: form.description || undefined,
				price: fromKc(form.priceKc),
				sortOrder: form.sortOrder,
			});
			flash('success', 'Saved — change recorded in history');
			editing = null;
		} catch (e) {
			flash('error', e instanceof Error ? e.message : 'Save failed');
		}
	}

	// New item form
	let newForm = { name: '', priceKc: 0, categoryId: '' as string };
	$: if (showNew && !newForm.categoryId && categories.length) newForm.categoryId = categories[0]._id;

	async function createNew() {
		if (!createItem || !newForm.name || !newForm.categoryId) {
			flash('error', 'Name and category are required');
			return;
		}
		flash('working', 'Creating…');
		try {
			await createItem({
				name: newForm.name,
				price: fromKc(newForm.priceKc),
				categoryId: newForm.categoryId as Id<'categories'>,
			});
			flash('success', 'Item created');
			showNew = false;
			newForm = { name: '', priceKc: 0, categoryId: categories[0]?._id ?? '' };
		} catch (e) {
			flash('error', e instanceof Error ? e.message : 'Create failed');
		}
	}

	async function handleToggle(item: Doc<'menuItems'>) {
		if (!toggleAvail) return;
		busyId = item._id;
		try {
			await toggleAvail({ id: item._id });
		} catch (e) {
			flash('error', e instanceof Error ? e.message : 'Toggle failed');
		} finally {
			busyId = null;
		}
	}
</script>

<svelte:head><title>Menu Items · Fulala admin</title></svelte:head>

<div class="page">
	<header class="page-header">
		<div class="title-row">
			<h1>Menu Items</h1>
			<WipBadge label="New surface" variant="solid" title="New management surface — being built out" />
		</div>
		<p class="subtitle">
			Manage <strong>menu.fulala.cz</strong> — {totalItems} items across {categories.length} categories.
			Every edit is versioned: open <em>History</em> to time-travel or restore.
		</p>
		<div class="header-actions">
			<button class="btn primary" on:click={() => (showNew = true)}>+ Add item</button>
			<a class="btn ghost" href="/admin/menu">Full editor →</a>
		</div>
	</header>

	{#if status}
		<div class="status {status.tone}" role="status">{status.msg}</div>
	{/if}

	{#if loading}
		<div class="loading">Loading menu…</div>
	{:else if categories.length === 0}
		<div class="loading">No categories yet.</div>
	{:else}
		{#each categories as category (category._id)}
			<section class="category">
				<header class="cat-header">
					<h2>{category.displayName ?? category.name}</h2>
					<span class="count">{category.items.length}</span>
				</header>

				<div class="items">
					{#each category.items as item (item._id)}
						{@const readiness = menuItemReadiness(item)}
						<article class="item" class:unavailable={!item.isAvailable}>
							<div class="thumb">
								{#if item.imageUrl}
									<img src={item.imageUrl} alt={displayName(item)} loading="lazy" />
								{:else}
									<div class="thumb-empty">No photo</div>
								{/if}
							</div>

							<div class="info">
								<div class="names">
									<span class="primary">{displayName(item)}</span>
									{#if secondaryName(item)}<span class="secondary">{secondaryName(item)}</span>{/if}
								</div>
								<div class="meta">
									<span class="price">{toKc(item.price)} Kč</span>
									{#if item.itemCode}<span class="code">{item.itemCode}</span>{/if}
									{#if !readiness.ready}
										<span class="draft" title={'Missing: ' + readiness.missing.join(', ')}>Draft</span>
									{/if}
								</div>
							</div>

							<div class="actions">
								<button
									class="pill {item.isAvailable ? 'on' : 'off'}"
									disabled={busyId === item._id}
									on:click={() => handleToggle(item)}
									title="Toggle availability"
								>
									{item.isAvailable ? 'Available' : 'Hidden'}
								</button>
								<button class="link" on:click={() => openEdit(item)}>Edit</button>
								<button
									class="link"
									on:click={() => (historyItem = { id: item._id, name: displayName(item) })}
								>
									History
								</button>
							</div>
						</article>
					{/each}
				</div>
			</section>
		{/each}
	{/if}
</div>

<!-- Edit modal -->
{#if editing}
	<div class="modal-backdrop" on:click={() => (editing = null)} role="presentation">
		<div class="modal" on:click|stopPropagation role="dialog" aria-label="Edit item">
			<h3>Edit item</h3>
			<label>Name (English)<input bind:value={form.name} /></label>
			<label>Name (Czech)<input bind:value={form.nameLocal} /></label>
			<label>Name (中文)<input bind:value={form.nameChinese} /></label>
			<label>Description<textarea rows="2" bind:value={form.description}></textarea></label>
			<div class="row">
				<label>Price (Kč)<input type="number" min="0" bind:value={form.priceKc} /></label>
				<label>Sort order<input type="number" bind:value={form.sortOrder} /></label>
			</div>
			<div class="wip-note">
				<WipBadge label="Soon" /> Image upload & options editing — use the
				<a href="/admin/menu">full editor</a> for now.
			</div>
			<div class="modal-actions">
				<button class="btn ghost" on:click={() => (editing = null)}>Cancel</button>
				<button class="btn primary" on:click={saveEdit}>Save</button>
			</div>
		</div>
	</div>
{/if}

<!-- New item modal -->
{#if showNew}
	<div class="modal-backdrop" on:click={() => (showNew = false)} role="presentation">
		<div class="modal" on:click|stopPropagation role="dialog" aria-label="New item">
			<h3>Add item</h3>
			<label>Name<input bind:value={newForm.name} placeholder="e.g. Steamed Pork Buns" /></label>
			<div class="row">
				<label>Price (Kč)<input type="number" min="0" bind:value={newForm.priceKc} /></label>
				<label>
					Category
					<select bind:value={newForm.categoryId}>
						{#each categories as c}<option value={c._id}>{c.displayName ?? c.name}</option>{/each}
					</select>
				</label>
			</div>
			<div class="modal-actions">
				<button class="btn ghost" on:click={() => (showNew = false)}>Cancel</button>
				<button class="btn primary" on:click={createNew}>Create</button>
			</div>
		</div>
	</div>
{/if}

<!-- History panel -->
{#if historyItem}
	<MenuItemHistory
		menuItemId={historyItem.id}
		itemName={historyItem.name}
		on:close={() => (historyItem = null)}
		on:restored={() => flash('success', 'Restored — recorded as a new version')}
	/>
{/if}

<style>
	.page {
		max-width: 980px;
		margin: 0 auto;
		padding: 1.5rem 1rem 4rem;
	}
	.page-header {
		margin-bottom: 1.5rem;
	}
	.title-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.title-row h1 {
		margin: 0;
		font-size: 1.6rem;
	}
	.subtitle {
		margin: 0.4rem 0 0;
		color: #666;
		font-size: 0.95rem;
	}
	.header-actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.9rem;
	}
	.btn {
		border: none;
		border-radius: 8px;
		padding: 0.5rem 0.9rem;
		font-weight: 600;
		font-size: 0.9rem;
		cursor: pointer;
		text-decoration: none;
		display: inline-flex;
		align-items: center;
	}
	.btn.primary {
		background: #c45a3b;
		color: #fff;
	}
	.btn.ghost {
		background: rgba(0, 0, 0, 0.05);
		color: #333;
	}
	.status {
		padding: 0.6rem 0.9rem;
		border-radius: 8px;
		margin-bottom: 1rem;
		font-size: 0.88rem;
		font-weight: 500;
	}
	.status.success {
		background: #ecfdf5;
		color: #047857;
	}
	.status.error {
		background: #fef2f2;
		color: #b91c1c;
	}
	.status.working {
		background: #eff6ff;
		color: #1d4ed8;
	}
	.loading {
		padding: 3rem;
		text-align: center;
		color: #999;
	}
	.category {
		margin-bottom: 1.75rem;
	}
	.cat-header {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		border-bottom: 2px solid #eee;
		padding-bottom: 0.4rem;
		margin-bottom: 0.75rem;
	}
	.cat-header h2 {
		margin: 0;
		font-size: 1.1rem;
	}
	.count {
		font-size: 0.75rem;
		color: #999;
		background: #f3f4f6;
		padding: 1px 8px;
		border-radius: 999px;
	}
	.items {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		padding: 0.6rem;
		border: 1px solid #eee;
		border-radius: 10px;
		background: #fff;
		transition: border-color 0.15s;
	}
	.item:hover {
		border-color: #ddd;
	}
	.item.unavailable {
		opacity: 0.6;
	}
	.thumb {
		width: 56px;
		height: 56px;
		border-radius: 8px;
		overflow: hidden;
		flex-shrink: 0;
		background: #f0f0f0;
	}
	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.thumb-empty {
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 0.6rem;
		color: #bbb;
		text-align: center;
	}
	.info {
		flex: 1;
		min-width: 0;
	}
	.names {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
	}
	.primary {
		font-weight: 600;
		color: #1a1a1a;
	}
	.secondary {
		font-size: 0.8rem;
		color: #888;
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.25rem;
	}
	.price {
		font-weight: 700;
		color: #16a34a;
		font-size: 0.9rem;
	}
	.code {
		font-size: 0.7rem;
		font-family: ui-monospace, monospace;
		color: #c45a3b;
		background: rgba(196, 90, 59, 0.1);
		padding: 1px 5px;
		border-radius: 4px;
	}
	.draft {
		font-size: 0.68rem;
		font-weight: 700;
		text-transform: uppercase;
		color: #b45309;
		background: rgba(245, 158, 11, 0.15);
		padding: 1px 6px;
		border-radius: 4px;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		flex-shrink: 0;
	}
	.pill {
		border: none;
		border-radius: 999px;
		padding: 4px 10px;
		font-size: 0.72rem;
		font-weight: 600;
		cursor: pointer;
	}
	.pill.on {
		background: #ecfdf5;
		color: #047857;
	}
	.pill.off {
		background: #f3f4f6;
		color: #9ca3af;
	}
	.pill:disabled {
		opacity: 0.5;
	}
	.link {
		background: none;
		border: none;
		color: #2563eb;
		font-size: 0.8rem;
		cursor: pointer;
		padding: 4px 6px;
	}
	.link:hover {
		text-decoration: underline;
	}
	/* Modals */
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.45);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 150;
		padding: 1rem;
	}
	.modal {
		background: #fff;
		border-radius: 14px;
		padding: 1.5rem;
		width: 100%;
		max-width: 440px;
		max-height: 90vh;
		overflow-y: auto;
	}
	.modal h3 {
		margin: 0 0 1rem;
	}
	.modal label {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.82rem;
		color: #555;
		margin-bottom: 0.75rem;
	}
	.modal input,
	.modal textarea,
	.modal select {
		border: 1px solid #ddd;
		border-radius: 8px;
		padding: 0.5rem;
		font-size: 0.95rem;
		font-family: inherit;
	}
	.row {
		display: flex;
		gap: 0.75rem;
	}
	.row label {
		flex: 1;
	}
	.wip-note {
		font-size: 0.78rem;
		color: #888;
		background: #fafafa;
		border-radius: 8px;
		padding: 0.6rem;
		margin: 0.25rem 0 1rem;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		flex-wrap: wrap;
	}
	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
</style>
