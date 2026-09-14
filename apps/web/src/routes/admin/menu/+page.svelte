<script lang="ts">
  import { browser } from '$app/environment';
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { api } from '$convex/_generated/api';
  import { Card, Badge } from '$lib/components/ui';

  const client = useConvexClient();
  const menuQ = browser ? useQuery(api.menu.getFullMenu) : null;
  const categoriesQ = browser ? useQuery(api.menu.getCategories) : null;

  let categories = $derived((categoriesQ?.data ?? []) as any[]);
  let allItems = $derived((menuQ?.data ?? []) as any[]);
  let byCategory = $derived((catId: string) => allItems.filter((i: any) => i.categoryId === catId));

  let activeCat = $state<string>('all');
  let visibleItems = $derived(activeCat === 'all' ? allItems : byCategory(activeCat));

  async function toggleAvail(id: string) {
    await client.mutation(api.menu.toggleAvailability, { id: id as any });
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

  <!-- Category tabs -->
  <div class="flex gap-2 mb-6 flex-wrap">
    <button
      class="px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
      class:bg-neutral-900={activeCat === 'all'}
      class:text-white={activeCat === 'all'}
      class:bg-neutral-100={activeCat !== 'all'}
      class:text-neutral-600={activeCat !== 'all'}
      on:click={() => activeCat = 'all'}
    >All</button>
    {#each categories as cat}
      <button
        class="px-3 py-1.5 rounded-full text-sm font-medium transition-colors"
        class:bg-neutral-900={activeCat === cat._id}
        class:text-white={activeCat === cat._id}
        class:bg-neutral-100={activeCat !== cat._id}
        class:text-neutral-600={activeCat !== cat._id}
        on:click={() => activeCat = cat._id}
      >{cat.displayName}</button>
    {/each}
  </div>

  <!-- Items list -->
  {#if visibleItems.length === 0}
    <div class="rounded-xl border border-dashed border-neutral-300 p-10 text-center">
      <p class="text-neutral-500">No items yet. Add your first dish.</p>
    </div>
  {:else}
    <div class="space-y-2">
      {#each visibleItems as item (item._id)}
        <div class="flex items-center gap-4 rounded-xl border border-neutral-200 bg-white p-4">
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
            on:click={() => toggleAvail(item._id)}
          >
            {item.isAvailable ? 'Available' : 'Sold out'}
          </button>
        </div>
      {/each}
    </div>
  {/if}
</div>
