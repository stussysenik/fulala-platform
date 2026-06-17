<script lang="ts">
  import { useQuery } from 'convex-svelte';
  import { api } from '$canonical/_generated/api';
  import { AdminHeader, DashboardMetric } from '$lib/components/admin';
  import { Card, Badge, Button } from '$lib/components/ui';

  // Today's date for reservations query
  const today = new Date().toISOString().split('T')[0];

  // Queries
  const orderStatsQuery     = useQuery(api.orders.getStats, () => ({}));
  const tableStatsQuery     = useQuery(api.tables.getStats, () => ({}));
  const reservationStatsQuery = useQuery(api.reservations.getStats, () => ({ date: today }));
  const activeBoardQuery    = useQuery(api.orders.listBoard, () => ({}));
  const todayResQuery       = useQuery(api.reservations.list, () => ({ date: today }));

  const orderStats = $derived(orderStatsQuery.data);
  const tableStats = $derived(tableStatsQuery.data);
  const reservationStats = $derived(reservationStatsQuery.data);

  // Top 5 active orders for the board card
  const activeOrders = $derived((activeBoardQuery.data ?? []).slice(0, 5));

  // Today's reservations sorted by time slot
  const todayReservations = $derived(
    [...(todayResQuery.data ?? [])].sort((a, b) => a.timeSlot.localeCompare(b.timeSlot))
  );

  function fmt(cents: number) {
    return Math.round(cents / 100).toLocaleString('cs-CZ') + ' Kč';
  }

  const statusColors: Record<string, 'warning' | 'success' | 'info' | 'danger' | 'default'> = {
    submitted: 'warning',
    confirmed: 'info',
    preparing: 'info',
    ready: 'success',
    served: 'success',
    completed: 'success',
    cancelled: 'danger',
  };

  const resStatusColors: Record<string, 'warning' | 'success' | 'info' | 'danger' | 'default'> = {
    pending: 'warning',
    confirmed: 'success',
    seated: 'info',
    completed: 'default',
    cancelled: 'danger',
    no_show: 'danger',
  };

  // For the order status bar — compute real percentages
  const activeTotal = $derived(
    (orderStats?.byStatus?.submitted ?? 0) +
    (orderStats?.byStatus?.confirmed ?? 0) +
    (orderStats?.byStatus?.preparing ?? 0) +
    (orderStats?.byStatus?.ready ?? 0) +
    (orderStats?.byStatus?.served ?? 0)
  );
  function pct(n: number) {
    return activeTotal > 0 ? Math.round((n / activeTotal) * 100) : 0;
  }
</script>

<svelte:head>
  <title>Dashboard – FULALA Admin</title>
</svelte:head>

<AdminHeader title="Dashboard" subtitle="Live overview for {today}" />

<!-- ── KPI row ─────────────────────────────────────────────────────────────── -->
<div class="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
  <DashboardMetric
    label="Orders today"
    value={orderStats?.todayCount ?? 0}
    variant="primary"
    loading={orderStatsQuery.isLoading}
  >
    {#snippet icon()}
      <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric
    label="Revenue today"
    value={fmt(orderStats?.revenueToday ?? 0)}
    variant="success"
    loading={orderStatsQuery.isLoading}
  >
    {#snippet icon()}
      <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric
    label="Tables free"
    value="{tableStats?.available ?? 0}/{tableStats?.total ?? 0}"
    variant="default"
    loading={tableStatsQuery.isLoading}
  >
    {#snippet icon()}
      <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric
    label="Reservations today"
    value="{reservationStats?.total ?? 0} · {reservationStats?.totalGuests ?? 0} guests"
    variant="warning"
    loading={reservationStatsQuery.isLoading}
  >
    {#snippet icon()}
      <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    {/snippet}
  </DashboardMetric>
</div>

<!-- ── Main content grid ───────────────────────────────────────────────────── -->
<div class="grid gap-6 lg:grid-cols-2">

  <!-- Active orders board -->
  <Card>
    {#snippet header()}
      <div class="flex items-center justify-between">
        <h2 class="font-semibold text-neutral-900">Active Orders</h2>
        <a href="/admin/orders" class="text-sm text-fulala-red hover:underline">View board →</a>
      </div>
    {/snippet}

    {#if activeBoardQuery.isLoading}
      <div class="space-y-3">
        {#each Array(3) as _}
          <div class="flex items-center justify-between py-2">
            <div class="h-4 w-32 animate-pulse rounded bg-neutral-100"></div>
            <div class="h-4 w-16 animate-pulse rounded bg-neutral-100"></div>
          </div>
        {/each}
      </div>
    {:else if activeOrders.length === 0}
      <p class="py-6 text-center text-sm text-neutral-400">No active orders</p>
    {:else}
      <div class="divide-y divide-neutral-50">
        {#each activeOrders as order}
          <div class="flex items-center justify-between py-2.5">
            <div class="flex items-center gap-3">
              <span class="font-mono text-xs text-neutral-400">#{order.orderNumber?.split('-')[1]}</span>
              <span class="text-sm font-medium text-neutral-800">
                {order.customerName || (order.tableId ? 'Table' : 'Takeout')}
              </span>
            </div>
            <div class="flex items-center gap-3">
              <span class="text-sm text-neutral-600">{fmt(order.total)}</span>
              <Badge variant={statusColors[order.status] ?? 'default'} size="sm">
                {order.status}
              </Badge>
            </div>
          </div>
        {/each}
      </div>
      {#if (activeBoardQuery.data?.length ?? 0) > 5}
        <p class="mt-2 text-xs text-neutral-400">
          +{(activeBoardQuery.data?.length ?? 0) - 5} more on the board
        </p>
      {/if}
    {/if}
  </Card>

  <!-- Order pipeline — Tufte: numbers + minimal bars, all data-driven -->
  <Card>
    {#snippet header()}
      <div class="flex items-center justify-between">
        <h2 class="font-semibold text-neutral-900">Order Pipeline</h2>
        <span class="text-sm text-neutral-400">{orderStats?.activeCount ?? 0} active</span>
      </div>
    {/snippet}

    <div class="space-y-3">
      {#each [
        { key: 'submitted', label: 'Submitted', color: 'bg-yellow-400' },
        { key: 'confirmed', label: 'Confirmed', color: 'bg-blue-400' },
        { key: 'preparing', label: 'Preparing', color: 'bg-indigo-400' },
        { key: 'ready',     label: 'Ready',     color: 'bg-green-500' },
        { key: 'served',    label: 'Served',    color: 'bg-emerald-400' },
      ] as row}
        {@const n = orderStats?.byStatus?.[row.key] ?? 0}
        {@const p = pct(n)}
        <div class="flex items-center gap-3">
          <span class="w-20 text-sm text-neutral-600">{row.label}</span>
          <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100">
            <div
              class="h-full rounded-full transition-all duration-500 {row.color}"
              style="width: {p}%"
            ></div>
          </div>
          <span class="w-4 text-right text-sm font-semibold text-neutral-800">{n}</span>
        </div>
      {/each}
    </div>
  </Card>

  <!-- Today's reservations — the most useful hostess view -->
  <Card>
    {#snippet header()}
      <div class="flex items-center justify-between">
        <h2 class="font-semibold text-neutral-900">Today's Reservations</h2>
        <a href="/admin/reservations" class="text-sm text-fulala-red hover:underline">All dates →</a>
      </div>
    {/snippet}

    {#if todayResQuery.isLoading}
      <div class="space-y-3">
        {#each Array(4) as _}
          <div class="h-10 animate-pulse rounded-lg bg-neutral-50"></div>
        {/each}
      </div>
    {:else if todayReservations.length === 0}
      <p class="py-6 text-center text-sm text-neutral-400">No reservations today</p>
    {:else}
      <div class="divide-y divide-neutral-50 text-sm">
        {#each todayReservations as res}
          <div class="flex items-center gap-3 py-2.5">
            <span class="w-11 font-mono text-neutral-500">{res.timeSlot}</span>
            <span class="min-w-0 flex-1 truncate font-medium text-neutral-800">{res.guestName}</span>
            <span class="text-neutral-400">{res.partySize}p</span>
            <Badge variant={resStatusColors[res.status] ?? 'default'} size="sm">
              {res.status}
            </Badge>
          </div>
        {/each}
      </div>

      <!-- Compact summary footer -->
      <div class="mt-3 flex gap-4 border-t border-neutral-50 pt-3 text-xs text-neutral-400">
        <span><span class="font-medium text-green-600">{reservationStats?.confirmed ?? 0}</span> confirmed</span>
        <span><span class="font-medium text-yellow-600">{reservationStats?.pending ?? 0}</span> pending</span>
        <span><span class="font-medium text-blue-600">{reservationStats?.seated ?? 0}</span> seated</span>
      </div>
    {/if}
  </Card>

  <!-- Quick actions -->
  <Card>
    {#snippet header()}
      <h2 class="font-semibold text-neutral-900">Quick Actions</h2>
    {/snippet}

    <div class="grid gap-2 sm:grid-cols-2">
      {#each [
        { href: '/admin/tables/floor-plan', label: 'Floor Plan', sub: 'Seat & move tables', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7', bg: 'bg-blue-50 text-blue-600' },
        { href: '/admin/reservations', label: 'Reservations', sub: 'Book a table', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z', bg: 'bg-green-50 text-green-600' },
        { href: '/admin/orders', label: 'Order Board', sub: 'Manage kitchen queue', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', bg: 'bg-fulala-red/10 text-fulala-red' },
        { href: '/admin/qr-codes', label: 'QR Codes', sub: 'Generate & print', icon: 'M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h2M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z', bg: 'bg-purple-50 text-purple-600' },
      ] as action}
        <a
          href={action.href}
          class="flex items-center gap-3 rounded-lg border border-neutral-100 p-3 transition-colors hover:bg-neutral-50"
        >
          <div class="rounded-lg p-2 {action.bg}">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d={action.icon} />
            </svg>
          </div>
          <div>
            <p class="text-sm font-medium text-neutral-900">{action.label}</p>
            <p class="text-xs text-neutral-400">{action.sub}</p>
          </div>
        </a>
      {/each}
    </div>
  </Card>
</div>
