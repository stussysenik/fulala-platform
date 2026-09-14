<script lang="ts">
  import { browser } from '$app/environment';
  import { onMount } from 'svelte';
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { api } from '$convex/_generated/api';

  const client = useConvexClient();
  const ordersQ = browser ? useQuery(api.kds.listKitchen) : null;
  let orders = $derived(ordersQ?.data ?? []);

  let now = Date.now();
  onMount(() => {
    const id = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(id);
  });

  function mins(ts: number) { return Math.floor((now - ts) / 60000); }

  type Stage = 'new' | 'preparing' | 'ready' | 'served';
  const columns: { key: Stage; label: string }[] = [
    { key: 'new', label: 'New' },
    { key: 'preparing', label: 'Preparing' },
    { key: 'ready', label: 'Ready' },
    { key: 'served', label: 'Served' },
  ];

  function stageOf(o: { kdsStatus: string | null }): Stage {
    return (o.kdsStatus as Stage) ?? 'new';
  }
  let byStage = $derived((s: Stage) => orders.filter((o: any) => stageOf(o) === s));

  let busy = false;
  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    try { await fn(); } finally { busy = false; }
  }
</script>

<svelte:head><title>Order Board — FULALA Admin</title></svelte:head>

<div class="h-[calc(100vh-3.5rem)] flex flex-col">
  <header class="mb-4 flex items-baseline justify-between">
    <div>
      <h1 class="text-2xl font-bold text-neutral-900">Order Board</h1>
      <p class="text-sm text-neutral-500">{orders.length} active · live</p>
    </div>
  </header>

  <div class="grid grid-cols-4 gap-4 flex-1 min-h-0">
    {#each columns as col (col.key)}
      <section class="flex flex-col min-h-0 rounded-xl border border-neutral-200 bg-neutral-50/50 p-3">
        <h2 class="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3 flex justify-between">
          {col.label}
          <span class="bg-neutral-900 text-white rounded-full px-2 py-0.5 text-[10px]">{byStage(col.key).length}</span>
        </h2>

        <div class="flex-1 overflow-y-auto space-y-2.5 min-h-0">
          {#each byStage(col.key) as o (o._id)}
            {@const age = mins(o.createdAt)}
            <article class="rounded-lg border bg-white p-3"
              class:border-amber-400={age >= 8 && col.key !== 'served'}
              class:border-red-400={age >= 15 && col.key !== 'served'}
              class:border-neutral-200={age < 8 || col.key === 'served'}>
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="font-extrabold tabular-nums bg-neutral-900 text-white rounded px-1.5 py-0.5 text-xs"
                  class:bg-amber-600={o.channel === 'special'}>
                  {o.dailyNumber ?? '—'}
                </span>
                <span class="text-[11px] text-neutral-400 tabular-nums shrink-0">{age}m</span>
              </div>

              <ul class="text-sm space-y-0.5 mb-2.5">
                {#each o.items as it}
                  <li class="flex gap-1.5">
                    <span class="font-semibold text-neutral-800">{it.quantity}×</span>
                    <span class="text-neutral-700">{it.name}</span>
                  </li>
                {/each}
              </ul>

              <div class="flex items-center gap-2 text-[11px] mb-2">
                <span class="font-semibold text-neutral-700">
                  {o.tableNumber ? `Table ${o.tableNumber}` : o.source}
                </span>
                <span class="ml-auto rounded-full border px-2 py-0.5 font-medium
                  {o.paymentStatus === 'paid' ? 'text-green-700 border-green-200 bg-green-50' : o.paymentStatus === 'refunded' ? 'text-red-700 border-red-200 bg-red-50' : 'text-neutral-500 border-neutral-200'}">
                  {o.paymentStatus === 'refunded' ? 'Refunded' : o.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                </span>
              </div>

              <div class="flex gap-1.5">
                {#if col.key === 'new'}
                  <button class="flex-1 py-1.5 rounded-md bg-neutral-900 text-white text-xs font-medium disabled:opacity-40" disabled={busy}
                    on:click={() => act(() => client.mutation(api.kds.advance, { orderId: o._id, to: 'preparing' }))}>
                    Start
                  </button>
                {:else if col.key === 'preparing'}
                  <button class="flex-1 py-1.5 rounded-md bg-amber-500 text-white text-xs font-medium disabled:opacity-40" disabled={busy}
                    on:click={() => act(() => client.mutation(api.kds.advance, { orderId: o._id, to: 'ready' }))}>
                    Ready
                  </button>
                {:else if col.key === 'ready'}
                  <button class="flex-1 py-1.5 rounded-md bg-green-600 text-white text-xs font-medium disabled:opacity-40" disabled={busy}
                    on:click={() => act(() => client.mutation(api.kds.advance, { orderId: o._id, to: 'served' }))}>
                    Serve
                  </button>
                {:else}
                  <button class="flex-1 py-1.5 rounded-md bg-neutral-600 text-white text-xs font-medium disabled:opacity-40" disabled={busy}
                    on:click={() => act(() => client.mutation(api.kds.complete, { orderId: o._id }))}>
                    Complete
                  </button>
                {/if}
              </div>

              {#if o.paymentStatus === 'unpaid'}
                <button class="w-full mt-1.5 py-1 rounded-md border border-green-200 text-green-700 text-[11px] font-medium disabled:opacity-40 hover:bg-green-50" disabled={busy}
                  on:click={() => act(() => client.mutation(api.paymentState.markCashPaid, { orderId: o._id }))}>
                  Mark cash paid
                </button>
              {/if}
            </article>
          {/each}

          {#if byStage(col.key).length === 0}
            <p class="text-center text-xs text-neutral-300 py-8">—</p>
          {/if}
        </div>
      </section>
    {/each}
  </div>
</div>
