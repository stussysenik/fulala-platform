<script lang="ts">
  import { useQuery } from 'convex-svelte';
  import { api } from '$convex/_generated/api';

  const trendsQuery = useQuery(api.orderAnalytics.dailyTrends, () => ({}));
  const recentQuery = useQuery(api.orderAnalytics.recentHistory, () => ({ limit: 50 }));

  let trends = $derived(trendsQuery.data);
  let recent = $derived(recentQuery.data ?? []);

  function fmt(n: number) { return n.toLocaleString('cs-CZ') + ' Kč'; }
  function fmtTime(ts: number) { return new Date(ts).toLocaleString('cs-CZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
</script>

<svelte:head><title>Revenue — FULALA Admin</title></svelte:head>

<div class="max-w-5xl">
  <header class="mb-6">
    <h1 class="text-2xl font-bold text-neutral-900">Revenue</h1>
    <p class="text-sm text-neutral-500 mt-1">Today's throughput and recent order ledger.</p>
  </header>

  <!-- Today summary -->
  <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
    <div class="rounded-xl border border-neutral-200 bg-white p-4">
      <p class="text-xs text-neutral-500 uppercase tracking-wide">Revenue Today</p>
      <p class="text-2xl font-bold text-neutral-900 mt-1">{fmt(trends?.summary?.totalRevenue ?? 0)}</p>
    </div>
    <div class="rounded-xl border border-neutral-200 bg-white p-4">
      <p class="text-xs text-neutral-500 uppercase tracking-wide">Orders</p>
      <p class="text-2xl font-bold text-neutral-900 mt-1">{trends?.summary?.orderCount ?? 0}</p>
    </div>
    <div class="rounded-xl border border-neutral-200 bg-white p-4">
      <p class="text-xs text-neutral-500 uppercase tracking-wide">Avg Order</p>
      <p class="text-2xl font-bold text-neutral-900 mt-1">{trends?.summary?.orderCount ? fmt(Math.round((trends.summary.totalRevenue / trends.summary.orderCount))) : '—'}</p>
    </div>
    <div class="rounded-xl border border-neutral-200 bg-white p-4">
      <p class="text-xs text-neutral-500 uppercase tracking-wide">Peak Hour</p>
      <p class="text-2xl font-bold text-neutral-900 mt-1">{trends?.summary?.peakHour != null ? `${trends.summary.peakHour}:00` : '—'}</p>
    </div>
  </div>

  <!-- Top items -->
  {#if trends?.summary?.topItems?.length}
    <div class="mb-8">
      <h2 class="font-semibold text-neutral-900 mb-3">Top Items Today</h2>
      <div class="flex flex-wrap gap-2">
        {#each trends.summary.topItems as item}
          <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100 text-sm text-neutral-700">
            {item.name} <span class="font-semibold text-neutral-900">×{item.quantity}</span>
          </span>
        {/each}
      </div>
    </div>
  {/if}

  <!-- Recent orders -->
  <h2 class="font-semibold text-neutral-900 mb-3">Recent Orders</h2>
  {#if recent.length === 0}
    <div class="rounded-xl border border-dashed border-neutral-300 p-8 text-center">
      <p class="text-neutral-500">No orders yet.</p>
    </div>
  {:else}
    <div class="rounded-xl border border-neutral-200 bg-white overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-neutral-50 text-neutral-500 text-xs uppercase">
          <tr>
            <th class="text-left px-4 py-2.5">Order</th>
            <th class="text-left px-4 py-2.5">Time</th>
            <th class="text-left px-4 py-2.5">Items</th>
            <th class="text-right px-4 py-2.5">Total</th>
            <th class="text-left px-4 py-2.5">Source</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-100">
          {#each recent as o (o._id)}
            <tr class="hover:bg-neutral-50">
              <td class="px-4 py-2.5 font-medium text-neutral-900">{o.orderNumber}</td>
              <td class="px-4 py-2.5 text-neutral-500">{fmtTime(o.createdAt)}</td>
              <td class="px-4 py-2.5 text-neutral-600">{o.itemCount} items</td>
              <td class="px-4 py-2.5 text-right font-medium text-neutral-900">{fmt(o.total)}</td>
              <td class="px-4 py-2.5">
                <span class="inline-flex px-2 py-0.5 rounded-full text-xs font-medium
                  {o.source === 'qr' ? 'bg-blue-100 text-blue-700' : o.source === 'staff' ? 'bg-purple-100 text-purple-700' : 'bg-neutral-100 text-neutral-600'}">
                  {o.source}
                </span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</div>
