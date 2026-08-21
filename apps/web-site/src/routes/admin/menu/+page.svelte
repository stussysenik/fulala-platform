<script lang="ts">
  import { browser } from '$app/environment';
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { api } from '$convex/_generated/api';
  import { Card, Badge } from '$lib/components/ui';
  import type { Id } from '$convex/_generated/dataModel';

  const client = useConvexClient();

  // getMenuItems returns a flat list — the same data the guest page shows
  // (minus the readiness filter, because admin sees drafts too).
  const itemsQ = browser ? useQuery(api.menu.getMenuItems) : null;
  const categoriesQ = browser ? useQuery(api.menu.getCategories) : null;

  function token(): string {
    if (!browser) return '';
    const match = document.cookie.match(/fulala_admin_session=([^;]+)/);
    if (!match) return '';
    try { return JSON.parse(decodeURIComponent(match[1]))?.token ?? ''; } catch { return ''; }
  }

  let categories = $derived((categoriesQ?.data ?? []) as any[]);
  let allItems = $derived((itemsQ?.data ?? []) as any[]);
  let byCategory = $derived((catId: string) => allItems.filter((i: any) => i.categoryId === catId));

  let activeCat = $state<string>('all');
  let visibleItems = $derived(activeCat === 'all' ? allItems : byCategory(activeCat));

  async function toggleAvail(id: string) {
    await client.mutation(api.menu.toggleAvailability, { id: id as any });
  }

  // ── Re-order items within the active category ───────────────────────────
  function itemsInActiveCat(): any[] {
    return activeCat === 'all'
      ? [...allItems].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      : byCategory(activeCat).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }

  async function moveItem(item: any, dir: -1 | 1) {
    const list = itemsInActiveCat();
    const idx = list.findIndex((i) => i._id === item._id);
    const swap = list[idx + dir];
    if (!swap) return;
    // Swap sortOrders in a single batch feel (two mutations, optimistic UI
    // reconciles on the live query).
    const aSort = swap.sortOrder ?? 0;
    const bSort = item.sortOrder ?? 0;
    await client.mutation(api.menu.updateMenuItem, { id: item._id, sortOrder: aSort, token: token() });
    await client.mutation(api.menu.updateMenuItem, { id: swap._id, sortOrder: bSort, token: token() });
  }

  // ── Re-order categories ─────────────────────────────────────────────────
  function sortedCats(): any[] {
    return [...categories].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }

  async function moveCategory(cat: any, dir: -1 | 1) {
    const list = sortedCats();
    const idx = list.findIndex((c) => c._id === cat._id);
    const swap = list[idx + dir];
    if (!swap) return;
    const aSort = swap.sortOrder ?? 0;
    const bSort = cat.sortOrder ?? 0;
    await client.mutation(api.menu.updateCategory, { id: cat._id, sortOrder: aSort, token: token() });
    await client.mutation(api.menu.updateCategory, { id: swap._id, sortOrder: bSort, token: token() });
  }
</script>

<svelte:head><title>Menu Items — FULALA Admin</title></svelte:head>

<div class="max-w-5xl">
  <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold text-neutral-900">Menu Items</h1>
      <p class="text-sm text-neutral-500 mt-1">{allItems.length} items across {categories.length} categories</p>
    </div>
  </header>

  <!-- Category tabs + re-order -->
  <div class="flex gap-2 mb-6 flex-wrap items-center">
    <button
      class="px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
      class:bg-neutral-900={activeCat === 'all'}
      class:text-white={activeCat === 'all'}
      class:bg-neutral-100={activeCat !== 'all'}
      class:text-neutral-600={activeCat !== 'all'}
      onclick={() => activeCat = 'all'}
    >All</button>
    {#each sortedCats() as cat (cat._id)}
      <div class="flex items-center gap-0.5">
        <button
          class="px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
          class:bg-neutral-900={activeCat === cat._id}
          class:text-white={activeCat === cat._id}
          class:bg-neutral-100={activeCat !== cat._id}
          class:text-neutral-600={activeCat !== cat._id}
          onclick={() => activeCat = cat._id}
        >{cat.displayName}</button>
        <button class="cat-arrow" title="Move category up" onclick={() => moveCategory(cat, -1)} aria-label="Move {cat.displayName} up">▲</button>
        <button class="cat-arrow" title="Move category down" onclick={() => moveCategory(cat, 1)} aria-label="Move {cat.displayName} down">▼</button>
      </div>
    {/each}
  </div>

  <!-- Items list -->
  {#if visibleItems.length === 0}
    <div class="rounded-xl border border-dashed border-neutral-300 p-10 text-center">
      <p class="text-neutral-500">No items yet. Add your first dish.</p>
    </div>
  {:else}
    <div class="space-y-2">
      {#each itemsInActiveCat() as item (item._id)}
        <div class="flex items-center gap-4 rounded-xl border border-neutral-200 bg-white p-4">
          <!-- Re-order buttons -->
          <div class="flex flex-col gap-0.5">
            <button class="item-arrow" title="Move up" onclick={() => moveItem(item, -1)} aria-label="Move {item.name} up">▲</button>
            <button class="item-arrow" title="Move down" onclick={() => moveItem(item, 1)} aria-label="Move {item.name} down">▼</button>
          </div>

          {#if item.imageUrl}
            <img src={item.imageUrl} alt="" class="h-14 w-14 rounded-lg object-cover" />
          {:else}
            <div class="h-14 w-14 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-400">
              <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          {/if}

          <div class="flex-1 min-w-0">
            <p class="font-medium text-neutral-900 truncate">{item.name}</p>
            {#if item.description}<p class="text-xs text-neutral-500 truncate">{item.description}</p>{/if}
          </div>

          <span class="text-sm font-semibold text-neutral-800">{item.price} Kč</span>

          <button
            class="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            class:bg-green-50={item.isAvailable}
            class:text-green-700={item.isAvailable}
            class:bg-red-50={!item.isAvailable}
            class:text-red-700={!item.isAvailable}
            onclick={() => toggleAvail(item._id)}
          >
            {item.isAvailable ? 'Available' : 'Sold out'}
          </button>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .item-arrow { width: 1.25rem; height: 1rem; font-size: 0.5rem; color: #aaa; border-radius: 0.25rem; display: grid; place-items: center; }
  .item-arrow:hover { background: #f5f5f5; color: #333; }
  .cat-arrow { width: 1rem; height: 1.25rem; font-size: 0.45rem; color: #aaa; border-radius: 0.25rem; display: grid; place-items: center; }
  .cat-arrow:hover { background: #e5e5e5; color: #333; }
</style>
