<script lang="ts">
	/**
	 * Shared gallery admin. Renders identically in both apps: public reads via
	 * `useQuery`, guarded writes via `useAdminMutation`, styled with the admin's
	 * own scoped tokens — no Tailwind, no UnoCSS.
	 */
	import { useQuery, useAdminMutation } from '@fulala/convex';
	import { api } from '$convex/_generated/api';
	import { t } from '../../i18n/store';

	const galleryItems = useQuery(api.gallery.list, {});
	const categories = useQuery(api.gallery.getCategories, {});
	const stats = useQuery(api.gallery.getStats, {});
	const mediaItems = useQuery(api.media.list, {});

	const toggleFeatured = useAdminMutation(api.gallery.toggleFeatured);
	const remove = useAdminMutation(api.gallery.remove);
	const create = useAdminMutation(api.gallery.create);
	const update = useAdminMutation(api.gallery.update);

	let activeCategory = $state('all');
	let showAddDialog = $state(false);
	let showEditDialog = $state(false);
	let selectedMediaId = $state('');
	let newCategory = $state('food');
	let newTitle = $state('');

	// Typed views of the subscribed stores. `useQuery` returns a Readable<T>,
	// so the value is read directly via `$` — there is no `.data` wrapper.
	const items = $derived($galleryItems ?? []);
	const media = $derived($mediaItems ?? []);
	let selectedItem = $state<typeof items[number] | null>(null);

	// Media IDs already live in the gallery — drives the 1:1 "live vs available"
	// badges in the picker so it's always clear what's already published.
	const liveMediaIds = $derived(new Set(items.map((i) => i.mediaId)));

	const categoryOptions = [
		{ value: 'food', label: 'Food' },
		{ value: 'interior', label: 'Interior' },
		{ value: 'team', label: 'Team' },
		{ value: 'events', label: 'Events' },
	];

	const filtered = $derived(
		activeCategory === 'all' ? items : items.filter((i) => i.category === activeCategory)
	);

	const tabs = $derived(() => {
		const base = [{ id: 'all', label: $t.cmsAll, badge: items.length }];
		const cats = $categories;
		if (!cats) return base;
		return [...base, ...cats.map((c) => ({ id: c.name, label: c.name, badge: c.count }))];
	});

	let addDialog = $state<HTMLDialogElement | null>(null);
	let editDialog = $state<HTMLDialogElement | null>(null);

	function openAdd() {
		selectedMediaId = '';
		newCategory = 'food';
		newTitle = '';
		showAddDialog = true;
		addDialog?.showModal();
	}

	function openEdit(item: NonNullable<typeof selectedItem>) {
		selectedItem = item;
		newCategory = item.category;
		newTitle = item.title ?? '';
		showEditDialog = true;
		editDialog?.showModal();
	}

	async function handleToggle(item: NonNullable<typeof selectedItem>) {
		await toggleFeatured({ id: item._id as never });
	}

	async function handleDelete(item: NonNullable<typeof selectedItem>) {
		if (confirm($t.cmsGalleryDeleteConfirm)) await remove({ id: item._id as never });
	}

	async function handleAdd() {
		if (!selectedMediaId) return;
		await create({ mediaId: selectedMediaId as never, category: newCategory, title: newTitle || undefined });
		showAddDialog = false;
		addDialog?.close();
	}

	async function handleUpdate() {
		if (!selectedItem) return;
		await update({ id: selectedItem._id as never, category: newCategory, title: newTitle || undefined });
		showEditDialog = false;
		selectedItem = null;
		editDialog?.close();
	}
</script>

<svelte:head>
	<title>{$t.cmsGalleryTitle} · Fulala</title>
</svelte:head>

<header class="page-head">
	<div>
		<h2>{$t.cmsGalleryTitle}</h2>
		<p class="sub">{$t.cmsGallerySubtitle}</p>
	</div>
	<div class="actions">
		<a class="btn" href="/admin/media">{$t.cmsGalleryMediaLibrary}</a>
		<button type="button" class="btn primary" onclick={openAdd}>{$t.cmsGalleryAddToGallery}</button>
	</div>
</header>

<!-- Stats -->
<div class="stats">
	<div class="stat">
		<span class="num">{$stats?.total ?? 0}</span>
		<span class="cap">{$t.cmsGalleryTotalItems}</span>
	</div>
	<div class="stat">
		<span class="num accent">{$stats?.featured ?? 0}</span>
		<span class="cap">{$t.cmsFeatured}</span>
	</div>
	<div class="stat">
		<span class="num">{$stats ? Object.keys($stats.byCategory).length : 0}</span>
		<span class="cap">{$t.cmsCategories}</span>
	</div>
</div>

<!-- Tabs -->
<div class="tabs" role="tablist">
	{#each tabs() as tab (tab.id)}
		<button
			type="button"
			role="tab"
			aria-selected={activeCategory === tab.id}
			class="tab"
			class:active={activeCategory === tab.id}
			onclick={() => (activeCategory = tab.id)}
		>
			{tab.label}
			<span class="badge">{tab.badge}</span>
		</button>
	{/each}
</div>

<!-- Grid -->
<div class="grid">
	{#if $galleryItems === undefined}
		{#each Array(8) as _}
			<div class="skel"></div>
		{/each}
	{:else if filtered.length === 0}
		<div class="empty">
			<p>{$t.cmsGalleryNoItems}</p>
			<button type="button" class="btn primary" onclick={openAdd}>{$t.cmsGalleryAddItem}</button>
		</div>
	{:else}
		{#each filtered as item (item._id)}
			<div class="card">
				{#if item.url}
					<img src={item.url} alt={item.title ?? ''} />
				{:else}
					<div class="placeholder">🖼️</div>
				{/if}

				<div class="overlay">
					{#if item.title}<p class="title">{item.title}</p>{/if}
					<p class="cat">{item.category}</p>
				</div>

				{#if item.isFeatured}
					<span class="feat">{$t.cmsGalleryFeaturedBadge}</span>
				{/if}

				<div class="tools">
					<button
						type="button"
						title={item.isFeatured ? $t.cmsGalleryRemoveFeatured : $t.cmsGalleryAddFeatured}
						onclick={() => handleToggle(item)}
					>
						<svg class="icon" class:on={item.isFeatured} viewBox="0 0 24 24">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
							/>
						</svg>
					</button>
					<button type="button" title={$t.cmsEdit} onclick={() => openEdit(item)}>
						<svg class="icon" viewBox="0 0 24 24">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
							/>
						</svg>
					</button>
					<button type="button" class="danger" title={$t.cmsDelete} onclick={() => handleDelete(item)}>
						<svg class="icon" viewBox="0 0 24 24">
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
							/>
						</svg>
					</button>
				</div>
			</div>
		{/each}
	{/if}
</div>

<!-- Add dialog -->
<dialog bind:this={addDialog} aria-labelledby="gal-add-title" onclose={() => (showAddDialog = false)}>
	<form method="dialog" onsubmit={handleAdd}>
		<h3 id="gal-add-title">{$t.cmsGalleryAddToGallery}</h3>

		<label class="field">
			<span>{$t.cmsGallerySelectMedia}</span>
			<div class="picker">
				{#if media.length}
					{#each media as m (m._id)}
						<button
							type="button"
							class="pick"
							class:on={selectedMediaId === m._id}
							class:live={liveMediaIds.has(m._id)}
							disabled={liveMediaIds.has(m._id)}
							title={liveMediaIds.has(m._id) ? $t.cmsLive : ''}
							onclick={() => (selectedMediaId = m._id)}
						>
							<img src={m.url} alt={m.alt ?? m.filename} />
							{#if liveMediaIds.has(m._id)}
								<span class="live-badge">{$t.cmsLive}</span>
							{/if}
						</button>
					{/each}
				{/if}
			</div>
		</label>

		<label class="field">
			<span>{$t.cmsCategory}</span>
			<select bind:value={newCategory}>
				{#each categoryOptions as opt}
					<option value={opt.value}>{opt.label}</option>
				{/each}
			</select>
		</label>

		<label class="field">
			<span>{$t.cmsTitleOptional}</span>
			<input bind:value={newTitle} />
		</label>

		<menu>
			<button type="button" class="btn" onclick={() => addDialog?.close()}>{$t.cmsCancel}</button>
			<button type="submit" class="btn primary" disabled={!selectedMediaId}>{$t.cmsGalleryAddToGallery}</button>
		</menu>
	</form>
</dialog>

<!-- Edit dialog -->
<dialog bind:this={editDialog} aria-labelledby="gal-edit-title" onclose={() => (showEditDialog = false)}>
	<form method="dialog" onsubmit={handleUpdate}>
		<h3 id="gal-edit-title">{$t.cmsGalleryEditTitle}</h3>

		<label class="field">
			<span>{$t.cmsCategory}</span>
			<select bind:value={newCategory}>
				{#each categoryOptions as opt}
					<option value={opt.value}>{opt.label}</option>
				{/each}
			</select>
		</label>

		<label class="field">
			<span>{$t.cmsTitleOptional}</span>
			<input bind:value={newTitle} />
		</label>

		<menu>
			<button type="button" class="btn" onclick={() => editDialog?.close()}>{$t.cmsCancel}</button>
			<button type="submit" class="btn primary">{$t.cmsSave}</button>
		</menu>
	</form>
</dialog>

<style>
	.page-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.25rem;
	}

	h2 {
		margin: 0;
		font-size: 1.25rem;
	}

	.sub {
		margin: 0.2rem 0 0;
		font-size: 0.85rem;
		color: var(--muted, #666);
	}

	.actions {
		display: flex;
		gap: 0.5rem;
	}

	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 1.25rem;
	}

	.stat {
		flex: 1;
		min-width: 6rem;
		padding: 0.85rem 1rem;
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 0.6rem;
		background: var(--surface, #fff);
	}

	.num {
		display: block;
		font-size: 1.5rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.num.accent {
		color: var(--accent, #b45309);
	}

	.cap {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted, #666);
	}

	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-bottom: 1.25rem;
	}

	.tab {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font: inherit;
		font-size: 0.8rem;
		padding: 0.35rem 0.7rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 999px;
		background: var(--surface, #fff);
		color: inherit;
		cursor: pointer;
	}

	.tab.active {
		border-color: currentColor;
		font-weight: 600;
	}

	.tab .badge {
		font-size: 0.68rem;
		padding: 0 0.4rem;
		border-radius: 999px;
		background: color-mix(in oklab, var(--muted, #666) 18%, transparent);
		color: var(--muted, #666);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
		gap: 0.75rem;
	}

	.card {
		position: relative;
		aspect-ratio: 1;
		overflow: hidden;
		border-radius: 0.6rem;
		background: color-mix(in oklab, var(--muted, #666) 8%, transparent);
	}

	.card img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 200ms ease;
	}

	.card:hover img {
		transform: scale(1.05);
	}

	.placeholder {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		font-size: 2rem;
	}

	.overlay {
		position: absolute;
		inset: auto 0 0 0;
		padding: 0.6rem;
		background: linear-gradient(to top, rgb(0 0 0 / 0.7), transparent);
		color: #fff;
		opacity: 0;
		transition: opacity 160ms ease;
	}

	.card:hover .overlay {
		opacity: 1;
	}

	.overlay .title {
		margin: 0;
		font-size: 0.82rem;
		font-weight: 600;
	}

	.overlay .cat {
		margin: 0;
		font-size: 0.72rem;
		opacity: 0.7;
		text-transform: capitalize;
	}

	.feat {
		position: absolute;
		top: 0.4rem;
		left: 0.4rem;
		font-size: 0.62rem;
		font-weight: 600;
		letter-spacing: 0.04em;
		padding: 0.15rem 0.45rem;
		border-radius: 999px;
		background: color-mix(in oklab, #b45309 20%, transparent);
		color: #b45309;
	}

	.tools {
		position: absolute;
		top: 0.4rem;
		right: 0.4rem;
		display: flex;
		gap: 0.25rem;
		opacity: 0;
		transition: opacity 160ms ease;
	}

	.card:hover .tools {
		opacity: 1;
	}

	.tools button {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border: 0;
		border-radius: 0.35rem;
		background: rgb(255 255 255 / 0.9);
		color: #333;
		cursor: pointer;
	}

	.tools button:hover {
		background: #fff;
	}

	.tools button.danger {
		color: #b3261e;
	}

	.icon {
		width: 1rem;
		height: 1rem;
		fill: none;
		stroke: currentColor;
	}

	.icon.on {
		fill: #b45309;
		stroke: #b45309;
	}

	.skel {
		aspect-ratio: 1;
		border-radius: 0.6rem;
		background: linear-gradient(
			90deg,
			color-mix(in oklab, var(--muted, #666) 8%, transparent) 25%,
			color-mix(in oklab, var(--muted, #666) 14%, transparent) 50%,
			color-mix(in oklab, var(--muted, #666) 8%, transparent) 75%
		);
		background-size: 200% 100%;
		animation: shimmer 1.4s infinite;
	}

	@keyframes shimmer {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}

	.empty {
		grid-column: 1 / -1;
		text-align: center;
		padding: 3rem;
		color: var(--muted, #666);
	}

	.empty p {
		margin: 0 0 0.75rem;
	}

	.btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font: inherit;
		font-size: 0.82rem;
		padding: 0.45rem 0.85rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.5rem;
		background: var(--surface, #fff);
		color: inherit;
		text-decoration: none;
		cursor: pointer;
	}

	.btn.primary {
		background: var(--accent, #2563eb);
		border-color: var(--accent, #2563eb);
		color: #fff;
	}

	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	dialog {
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 0.7rem;
		padding: 1.1rem 1.25rem;
		max-width: 32rem;
		width: 100%;
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}

	dialog h3 {
		margin: 0 0 0.8rem;
		font-size: 1rem;
	}

	.field {
		display: grid;
		gap: 0.3rem;
		margin-bottom: 0.8rem;
		font-size: 0.8rem;
		color: var(--muted, #666);
	}

	.field input,
	.field select {
		font: inherit;
		font-size: 0.88rem;
		padding: 0.45rem 0.55rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.4rem;
		background: var(--surface, #fff);
		color: inherit;
	}

	.picker {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4rem, 1fr));
		gap: 0.4rem;
		max-height: 12rem;
		overflow-y: auto;
	}

	.pick {
		position: relative;
		aspect-ratio: 1;
		overflow: hidden;
		border: 2px solid transparent;
		border-radius: 0.4rem;
		padding: 0;
		cursor: pointer;
	}

	.pick.on {
		border-color: var(--accent, #2563eb);
	}

	.pick.live {
		border-color: color-mix(in oklab, #15803d 60%, transparent);
		cursor: default;
	}

	.pick.live img {
		filter: saturate(0.6) brightness(0.95);
	}

	.pick:disabled {
		pointer-events: none;
	}

	.live-badge {
		position: absolute;
		inset: auto auto 0.2rem 0.2rem;
		right: 0.2rem;
		font-size: 0.58rem;
		font-weight: 600;
		letter-spacing: 0.03em;
		padding: 0.1rem 0.35rem;
		border-radius: 999px;
		background: color-mix(in oklab, #15803d 18%, transparent);
		color: #15803d;
	}

	.pick img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	menu {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
		list-style: none;
		margin: 0.5rem 0 0;
		padding: 0;
	}
</style>
