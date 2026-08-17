<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { adminSession } from '$lib/auth/session';
	import { t } from '$lib/i18n/store';
	import type { Id } from '../../../../convex/_generated/dataModel';

	const token = $derived($adminSession?.token ?? '');
	let selectedCategory = $state<string | undefined>(undefined);
	let featuredOnly = $state(false);

	const galleryQ = browser
		? useQuery(api.gallery.list, {
				category: selectedCategory,
				featuredOnly: featuredOnly ? true : undefined,
			})
		: null;
	const categoriesQ = browser ? useQuery(api.gallery.getCategories, {}) : null;
	const toggleFeaturedMutation = browser ? useMutation(api.gallery.toggleFeatured) : null;
	const deleteMutation = browser ? useMutation(api.gallery.remove) : null;

	let galleryItems = $derived($galleryQ ?? []);
	let categories = $derived($categoriesQ ?? []);

	let busy = $state(false);

	async function handleToggleFeatured(id: Id<'galleryItems'>) {
		if (!toggleFeaturedMutation || !token || busy) return;
		busy = true;
		try {
			await toggleFeaturedMutation({ token, id });
		} finally {
			busy = false;
		}
	}

	async function handleDelete(id: Id<'galleryItems'>) {
		if (!deleteMutation || !token || busy) return;
		const ok = browser ? window.confirm('Delete this gallery photo?') : false;
		if (!ok) return;

		busy = true;
		try {
			await deleteMutation({ token, id });
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>{$t.adminNavGallery} — Fulala Admin</title>
</svelte:head>

<div class="gallery-page">
	<header class="page-header">
		<div>
			<div class="badge-row">
				<span class="media-pill">HISTORICAL MEDIA &amp; DISH ARCHIVE</span>
			</div>
			<h1>{$t.adminNavGallery}</h1>
			<p class="subtitle">
				Visual timeline of restaurant dishes, events, interior, and team moments recorded across all service days.
			</p>
		</div>
	</header>

	<!-- Filters & Categories -->
	<section class="filter-bar">
		<div class="cat-pills">
			<button
				class="cat-pill"
				class:active={selectedCategory === undefined && !featuredOnly}
				on:click={() => { selectedCategory = undefined; featuredOnly = false; }}
			>
				All Media ({galleryItems.length})
			</button>
			{#each categories as cat}
				<button
					class="cat-pill"
					class:active={selectedCategory === cat.name}
					on:click={() => { selectedCategory = cat.name; featuredOnly = false; }}
				>
					{cat.name} ({cat.count})
				</button>
			{/each}
			<button
				class="cat-pill featured"
				class:active={featuredOnly}
				on:click={() => { featuredOnly = !featuredOnly; selectedCategory = undefined; }}
			>
				★ Featured Only
			</button>
		</div>
	</section>

	<!-- Gallery Grid -->
	<section class="gallery-grid">
		{#if galleryItems.length === 0}
			<div class="empty-state">
				<p>No gallery items in this category.</p>
			</div>
		{:else}
			{#each galleryItems as item (item._id)}
				<article class="gallery-card">
					<div class="img-wrapper">
						{#if item.url}
							<img src={item.url} alt={item.title || item.category} class="gallery-img" />
						{:else}
							<div class="img-placeholder">No Image URL</div>
						{/if}
						<button
							class="star-badge"
							class:active={item.isFeatured}
							on:click={() => handleToggleFeatured(item._id)}
							title="Toggle Featured"
						>
							★
						</button>
					</div>

					<div class="card-info">
						<div class="info-top">
							<span class="cat-tag">{item.category}</span>
							<span class="date-tag">{new Date(item.createdAt).toLocaleDateString('cs-CZ')}</span>
						</div>
						<h3 class="item-title">{item.title || 'Untitled Photo'}</h3>
						{#if item.description}
							<p class="item-desc">{item.description}</p>
						{/if}

						<div class="item-actions">
							<button class="delete-btn" on:click={() => handleDelete(item._id)}>Delete</button>
						</div>
					</div>
				</article>
			{/each}
		{/if}
	</section>
</div>

<style>
	.gallery-page { max-width: 1200px; margin: 0 auto; padding-bottom: 40px; }
	.page-header { margin-bottom: 20px; }
	.badge-row { margin-bottom: 6px; }
	.media-pill { font-size: 0.65rem; font-weight: 800; background: #0f172a; color: #fff; padding: 2px 8px; border-radius: 4px; letter-spacing: 0.05em; }
	h1 { margin: 0 0 4px; font-size: 1.6rem; font-weight: 700; color: #111; }
	.subtitle { margin: 0; font-size: 0.875rem; color: #666; max-width: 600px; }

	.filter-bar { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 16px; margin-bottom: 24px; }
	.cat-pills { display: flex; flex-wrap: wrap; gap: 8px; }
	.cat-pill { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 20px; padding: 5px 12px; font-size: 0.8rem; cursor: pointer; text-transform: capitalize; transition: all 0.15s; }
	.cat-pill:hover { background: #fee2e2; border-color: #fca5a5; }
	.cat-pill.active { background: #111; color: #fff; border-color: #111; }
	.cat-pill.featured.active { background: #eab308; color: #fff; border-color: #ca8a04; }

	.gallery-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
	.gallery-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.03); display: flex; flex-direction: column; }
	.img-wrapper { position: relative; width: 100%; height: 200px; background: #f3f4f6; }
	.gallery-img { width: 100%; height: 100%; object-fit: cover; }
	.img-placeholder { display: flex; align-items: center; justify-content: center; height: 100%; color: #9ca3af; font-size: 0.8rem; }
	.star-badge { position: absolute; top: 10px; right: 10px; border: none; background: rgba(0,0,0,0.5); color: #fff; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 1rem; transition: all 0.15s; }
	.star-badge.active { background: #eab308; color: #fff; }

	.card-info { padding: 14px; flex: 1; display: flex; flex-direction: column; justify-content: space-between; }
	.info-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
	.cat-tag { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; background: #f3f4f6; padding: 2px 6px; border-radius: 4px; color: #4b5563; }
	.date-tag { font-size: 0.7rem; color: #9ca3af; }
	.item-title { margin: 0 0 4px; font-size: 0.95rem; font-weight: 600; color: #111; }
	.item-desc { margin: 0 0 10px; font-size: 0.75rem; color: #6b7280; line-height: 1.3; }

	.item-actions { display: flex; justify-content: flex-end; border-top: 1px solid #f3f4f6; padding-top: 8px; margin-top: 6px; }
	.delete-btn { border: none; background: transparent; color: #dc2626; font-size: 0.75rem; cursor: pointer; font-weight: 500; }
	.delete-btn:hover { text-decoration: underline; }

	.empty-state { grid-column: 1 / -1; padding: 40px; text-align: center; color: #9ca3af; background: #fff; border: 1px dashed #e5e7eb; border-radius: 12px; }
</style>
