<script lang="ts">
  import { useQuery } from 'convex-svelte';
  import { api } from '$convex/_generated/api';
  import { AdminHeader, DashboardMetric } from '$lib/components/admin';
  import { Card } from '$lib/components/ui';

  // All surfaces read the same Convex backend — web-site imports the canonical
  // generated api via the $convex alias, so every capability is reachable here.
  const reservationStatsQuery = useQuery(api.reservations.getStats, () => ({}));
  const reservationStats = $derived(reservationStatsQuery.data);

  const menuStatsQuery = useQuery(api.archive.getMenuStats, () => ({}));
  const menuStats = $derived(menuStatsQuery.data);

  const menuQ = useQuery(api.menu.getMenuItems, () => ({}));
  const menuItems = $derived(((menuQ?.data ?? []) as any[]).slice(0, 6));

  const tablesQuery = useQuery(api.tables.listTables, () => ({}));
  const tables = $derived(tablesQuery.data ?? []);

  // Quick actions: every admin capability, grouped by job-to-be-done.
  const quickActions = [
    {
      href: '/admin/menu',
      label: 'Menu Items',
      hint: 'Add, edit, dishes & prices',
      tint: 'bg-fulala-red/10 text-fulala-red',
      icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
    },
    {
      href: '/admin/qr-codes',
      label: 'QR Codes',
      hint: 'Generate per-table codes',
      tint: 'bg-purple-100 text-purple-600',
      icon: 'M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z',
    },
    {
      href: '/admin/board',
      label: 'Order Board',
      hint: 'Live kitchen display',
      tint: 'bg-orange-100 text-orange-600',
      icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
    },
    {
      href: '/admin/reservations',
      label: 'Reservations',
      hint: 'Bookings & table assignment',
      tint: 'bg-fulala-red/10 text-fulala-red',
      icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    },
    {
      href: '/admin/revenue',
      label: 'Revenue',
      hint: 'Orders, trends, revenue',
      tint: 'bg-blue-100 text-blue-600',
      icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
    },
    {
      href: '/admin/costs',
      label: 'Monthly Costs',
      hint: 'Burn rate, budgets, bills',
      tint: 'bg-red-100 text-red-600',
      icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z',
    },
    {
      href: '/admin/shopping',
      label: 'Shopping',
      hint: 'Procurement lists',
      tint: 'bg-teal-100 text-teal-600',
      icon: 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z',
    },
    {
      href: '/admin/quests',
      label: 'Quests',
      hint: 'Staff tasks & goals',
      tint: 'bg-yellow-100 text-yellow-600',
      icon: 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z',
    },
    {
      href: '/admin/print',
      label: 'Print Menu',
      hint: 'A4 printable sheet',
      tint: 'bg-neutral-100 text-neutral-600',
      icon: 'M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z',
    },
    {
      href: '/admin/gallery',
      label: 'Gallery',
      hint: 'Curate featured imagery',
      tint: 'bg-green-100 text-green-600',
      icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
    },
    {
      href: '/admin/media',
      label: 'Media',
      hint: 'Upload & manage images',
      tint: 'bg-teal-100 text-teal-600',
      icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
    },
  ];
</script>

<svelte:head>
  <title>Dashboard — FULALA Admin</title>
</svelte:head>

<AdminHeader
  title="Dashboard"
  subtitle="Everything happening across your restaurant."
/>

<!-- Live metrics: reservations + menu health -->
<div class="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
  <DashboardMetric label="Reservations Today" value={reservationStats?.total ?? 0} variant="primary">
    {#snippet icon()}
      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric label="Menu Items" value={menuStats?.totalItems ?? menuItems.length} variant="success">
    {#snippet icon()}
      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric label="Available" value={menuStats?.availableItems ?? '—'} variant="success">
    {#snippet icon()}
      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric label="Sold Out" value={menuStats?.unavailableItems ?? '—'} variant="warning">
    {#snippet icon()}
      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    {/snippet}
  </DashboardMetric>
</div>

<!-- Quick actions: every admin capability -->
<Card>
  {#snippet header()}
    <h2 class="font-semibold text-neutral-900">Quick Actions</h2>
  {/snippet}

  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {#each quickActions as action}
      <a
        href={action.href}
        class="flex items-center gap-3 rounded-lg border border-neutral-200 p-3.5 transition-colors hover:bg-neutral-50 hover:border-neutral-300"
      >
        <div class="rounded-lg p-2 {action.tint}">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d={action.icon} />
          </svg>
        </div>
        <div>
          <p class="font-medium text-neutral-900 text-sm">{action.label}</p>
          <p class="text-xs text-neutral-500">{action.hint}</p>
        </div>
      </a>
    {/each}
  </div>
</Card>

<!-- Recent menu items — actual data, no blank state -->
{#if menuItems.length > 0}
  <div class="mt-8">
    <div class="flex items-center justify-between mb-4">
      <h2 class="font-semibold text-neutral-900">Menu Items</h2>
      <a href="/admin/menu" class="text-sm text-fulala-red hover:underline">Manage all →</a>
    </div>
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {#each menuItems as item (item._id)}
        <div class="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3">
          {#if item.imageUrl}
            <img src={item.imageUrl} alt="" class="h-12 w-12 rounded-lg object-cover" />
          {:else}
            <div class="h-12 w-12 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-400">
              <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          {/if}
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-neutral-900 truncate">{item.name ?? 'Untitled'}</p>
            <p class="text-xs text-neutral-500">{item.categoryId ?? 'Uncategorized'}</p>
          </div>
          <span class="text-sm font-medium text-neutral-700">
            {item.price ? `${item.price} Kč` : '—'}
          </span>
        </div>
      {/each}
    </div>
  </div>
{:else}
  <div class="mt-8">
    <div class="flex items-center justify-between mb-4">
      <h2 class="font-semibold text-neutral-900">Menu Items</h2>
      <a href="/admin/menu" class="text-sm text-fulala-red hover:underline">Add items →</a>
    </div>
    <div class="rounded-lg border border-dashed border-neutral-300 p-8 text-center">
      <p class="text-neutral-500 mb-2">No menu items yet.</p>
      <a href="/admin/menu" class="text-sm text-fulala-red hover:underline">Add your first dish →</a>
    </div>
  </div>
{/if}
