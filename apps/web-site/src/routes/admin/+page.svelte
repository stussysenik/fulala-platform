<script lang="ts">
  import { useQuery } from '@fulala/convex';
  import { api } from '$convex/_generated/api';
  import { AdminHeader, DashboardMetric } from '$lib/components/admin';
  import { Card } from '$lib/components/ui';

  // web-site's admin owns the CMS surfaces (reservations, gallery, media).
  // Order/table/KDS dashboards live in the platform app (web-menu), not here.
  // The shared useQuery returns a Readable<T | undefined> store — read it via `$`.
  const reservationStatsQuery = useQuery(api.reservations.getStats, {});
  const reservationStats = $derived($reservationStatsQuery);

  const quickActions = [
    {
      href: '/admin/reservations',
      label: 'Reservations',
      hint: 'Bookings & table assignment',
      tint: 'bg-fulala-red/10 text-fulala-red',
      icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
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
      tint: 'bg-blue-100 text-blue-600',
      icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
    },
  ];
</script>

<svelte:head>
  <title>Dashboard - FULALA Admin</title>
</svelte:head>

<AdminHeader
  title="Dashboard"
  subtitle="Content & reservations for fulala.cz."
/>

<!-- Reservation metrics (real data) -->
<div class="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
  <DashboardMetric label="Reservations Today" value={reservationStats?.total ?? 0} variant="primary">
    {#snippet icon()}
      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric label="Confirmed" value={reservationStats?.confirmed ?? 0} variant="success">
    {#snippet icon()}
      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric label="Seated" value={reservationStats?.seated ?? 0} variant="default">
    {#snippet icon()}
      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    {/snippet}
  </DashboardMetric>

  <DashboardMetric label="Expected Guests" value={reservationStats?.totalGuests ?? 0} variant="warning">
    {#snippet icon()}
      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4z" />
      </svg>
    {/snippet}
  </DashboardMetric>
</div>

<!-- Quick actions (kept CMS surfaces only) -->
<Card>
  {#snippet header()}
    <h2 class="font-semibold text-neutral-900">Quick Actions</h2>
  {/snippet}

  <div class="grid gap-3 sm:grid-cols-3">
    {#each quickActions as action}
      <a
        href={action.href}
        class="flex items-center gap-3 rounded-lg border border-neutral-200 p-4 transition-colors hover:bg-neutral-50"
      >
        <div class="rounded-lg p-2 {action.tint}">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d={action.icon} />
          </svg>
        </div>
        <div>
          <p class="font-medium text-neutral-900">{action.label}</p>
          <p class="text-sm text-neutral-500">{action.hint}</p>
        </div>
      </a>
    {/each}
  </div>
</Card>
