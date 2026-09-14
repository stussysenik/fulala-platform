<script lang="ts">
  import { browser } from '$app/environment';
  import { useQuery } from 'convex-svelte';
  import { api } from '$convex/_generated/api';

  const menuQ = browser ? useQuery(api.menu.getMenuItems) : null;
  const scheduleQ = browser ? useQuery(api.settings.getMenuSchedule) : null;
  const infoQ = browser ? useQuery(api.settings.getCustomerInfo) : null;

  let items = $derived((menuQ?.data ?? []) as any[]);
  let schedule = $derived(scheduleQ?.data);
  let info = $derived(infoQ?.data);

  function handlePrint() { window.print(); }
</script>

<svelte:head>
  <title>Print Menu — FULALA Admin</title>
  <style>
    @page { size: A4 portrait; margin: 15mm 20mm; }
    @media print {
      .controls { display: none !important; }
      .sidebar { display: none !important; }
      main { margin-left: 0 !important; padding: 0 !important; }
    }
  </style>
</svelte:head>

<div class="max-w-3xl">
  <div class="controls mb-6 flex items-center justify-between">
    <div>
      <h1 class="text-2xl font-bold text-neutral-900">Print Menu</h1>
      <p class="text-sm text-neutral-500 mt-1">{items.length} items</p>
    </div>
    <button class="px-4 py-2 rounded-lg bg-neutral-900 text-white text-sm font-medium" on:click={handlePrint}>
      Print A4
    </button>
  </div>

  <!-- Printable sheet -->
  <div class="rounded-xl border border-neutral-200 bg-white p-8 print-sheet">
    <header class="text-center mb-8">
      <h2 class="text-3xl font-bold text-neutral-900">FULALA</h2>
      <p class="text-sm text-neutral-500 mt-1">Old School New Soul</p>
      {#if schedule}<p class="text-xs text-neutral-400 mt-2">Week {schedule.weekNumber}</p>{/if}
    </header>

    {#if items.length === 0}
      <p class="text-center text-neutral-400 py-10">No menu items yet.</p>
    {:else}
      <div class="space-y-4">
        {#each items as item (item._id)}
          <div class="flex items-baseline justify-between gap-4">
            <div>
              <span class="font-medium text-neutral-900">{item.name}</span>
              {#if item.description}<span class="text-neutral-400 text-sm ml-2">{item.description}</span>{/if}
            </div>
            <span class="font-semibold text-neutral-800 shrink-0">{item.price} Kč</span>
          </div>
        {/each}
      </div>
    {/if}

    {#if info}
      <footer class="mt-10 pt-6 border-t border-neutral-200 text-center text-xs text-neutral-400">
        {#if info.sections?.[0]}<p>{info.sections[0].title}</p>{/if}
      </footer>
    {/if}
  </div>
</div>
