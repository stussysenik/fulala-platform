<script lang="ts">
  import { browser } from '$app/environment';
  import { onMount } from 'svelte';
  import { useQuery } from '$lib/convex';
  import { api } from '$convex/_generated/api';
  import { quickActions, computeOrderMetrics } from '$lib/admin/domain';
  import { OrderStream } from '$lib/admin/orderStream';
  import { Subscription } from 'rxjs';

  // ── Live board data ───────────────────────────────────────────────────────
  // kds.listKitchen is the command center feed: every submitted order, sorted
  // by dueAt, with kdsStatus. The raw Convex query flows into an RxJS stream
  // that re-bands urgency every tick — rows go overdue the second they do.
  const kitchenQ = browser ? useQuery(api.kds.listKitchen, {}) : null;
  const stream = new OrderStream();
  let orders = $state<any[]>([]);

  // Project a flat state from (status, kdsStatus) — mirrors the server's
  // projectStatus so the UI and the board agree on what "active" means.
  function projectState(o: { kdsStatus: string | null }): string {
    if (o.kdsStatus) return o.kdsStatus;
    return 'submitted';
  }

  // When new Convex data arrives, project it into the stream.
  $effect(() => {
    const raw = $kitchenQ;
    if (!raw) return;
    const projected = raw.map((o: any) => ({
      _id: o._id,
      dailyNumber: o.dailyNumber,
      orderType: o.orderType ?? 'dine_in',
      state: projectState(o),
      dueAt: o.dueAt ?? o.createdAt,
      total: o.total,
      itemCount: o.items?.reduce((n: number, i: any) => n + i.quantity, 0) ?? 0,
      createdAt: o.createdAt,
    }));
    stream.next(projected);
  });

  // Subscribe to the RxJS stream — updates orders[] every tick.
  // Also run the live clock. Single onMount = single cleanup.
  onMount(() => {
    const sub: Subscription = stream.orders$.subscribe((o) => (orders = o));
    const id = setInterval(() => (now = Date.now()), 1000);
    return () => { sub.unsubscribe(); clearInterval(id); };
  });

  // Derived metrics from the live, re-banded orders.
  const metrics = $derived(computeOrderMetrics(orders));
  const overdue = $derived(orders.filter((o) => o.urgency === 'overdue').length);
  const dueWithinHour = $derived(
    orders.filter((o) => o.urgency === 'now' || o.urgency === 'soon').length,
  );

  // ── Session ───────────────────────────────────────────────────────────────
  // Admin layout is ssr=false — localStorage is safe at module scope.
  let now = $state(Date.now());
  let userName: string;
  try { userName = JSON.parse(localStorage.getItem('fulala_admin_session') ?? '{}').name ?? 'Staff'; } catch { userName = 'Staff'; }

  // ── Menu stats ────────────────────────────────────────────────────────────
  const menuStatsQ = browser ? useQuery(api.archive.getMenuStats, {}) : null;
  const menuStats = $derived($menuStatsQ ?? null);
</script>

<svelte:head>
  <title>Command Center — FULALA Admin</title>
</svelte:head>

<div class="mx-auto max-w-7xl">
  <!-- Header: who + live clock -->
  <div class="mb-6 flex items-center justify-between">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Command Center</h1>
      <p class="text-sm text-gray-500">
        {userName} · {new Date(now).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })}
      </p>
    </div>
    <div class="flex items-center gap-3">
      <span class="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
        <span class="h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
        Live
      </span>
      <a href="/" target="_blank" class="text-sm text-gray-500 hover:text-gray-700">← Customer view</a>
    </div>
  </div>

  <!-- Live order stats — the execution state -->
  <div class="mb-6 grid grid-cols-4 gap-4">
    <div class="rounded-xl border border-gray-200 bg-white p-4">
      <div class="flex items-center justify-between">
        <span class="text-xs font-semibold uppercase tracking-wider text-gray-400">Active</span>
        <span class="h-2.5 w-2.5 rounded-full bg-blue-500"></span>
      </div>
      <div class="mt-1 text-3xl font-extrabold text-gray-900">{metrics.active}</div>
      <div class="text-xs text-gray-500">Awaiting kitchen</div>
    </div>
    <div class="rounded-xl border border-gray-200 bg-white p-4">
      <div class="flex items-center justify-between">
        <span class="text-xs font-semibold uppercase tracking-wider text-gray-400">Preparing</span>
        <span class="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
      </div>
      <div class="mt-1 text-3xl font-extrabold text-gray-900">{metrics.preparing}</div>
      <div class="text-xs text-gray-500">In the kitchen</div>
    </div>
    <div class="rounded-xl border border-gray-200 bg-white p-4">
      <div class="flex items-center justify-between">
        <span class="text-xs font-semibold uppercase tracking-wider text-gray-400">Ready</span>
        <span class="h-2.5 w-2.5 rounded-full bg-green-500"></span>
      </div>
      <div class="mt-1 text-3xl font-extrabold text-gray-900">{metrics.ready}</div>
      <div class="text-xs text-gray-500">To serve</div>
    </div>
    <div class="rounded-xl border border-gray-200 bg-white p-4">
      <div class="flex items-center justify-between">
        <span class="text-xs font-semibold uppercase tracking-wider text-gray-400">Total today</span>
        <span class="h-2.5 w-2.5 rounded-full bg-gray-400"></span>
      </div>
      <div class="mt-1 text-3xl font-extrabold text-gray-900">{orders.length}</div>
      <div class="text-xs text-gray-500">Open orders</div>
    </div>
  </div>

  <!-- Quick actions grid -->
  <h2 class="mb-3 text-xs font-bold uppercase tracking-widest text-gray-400">Operations</h2>
  <div class="mb-6 grid grid-cols-4 gap-3">
    {#each quickActions as action}
      <a
        href={action.href}
        class="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-3.5 transition-all hover:border-fulala-red/30 hover:shadow-md hover:-translate-y-0.5"
      >
        <span class="rounded-lg p-2 text-lg {action.accent}">{action.icon}</span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-gray-900">{action.label}</p>
          <p class="text-xs text-gray-500 truncate">{action.desc}</p>
        </div>
        <span class="text-gray-300">→</span>
      </a>
    {/each}
  </div>

  <!-- Day strip: urgency -->
  <div class="mb-6 grid grid-cols-3 gap-4">
    <div class="rounded-xl border border-gray-200 bg-white p-4">
      <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">Overdue</p>
      <p class="mt-1 text-2xl font-extrabold {overdue > 0 ? 'text-red-600' : 'text-gray-900'}">{overdue}</p>
    </div>
    <div class="rounded-xl border border-gray-200 bg-white p-4">
      <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">Due within hour</p>
      <p class="mt-1 text-2xl font-extrabold text-gray-900">{dueWithinHour}</p>
    </div>
    <div class="rounded-xl border border-gray-200 bg-white p-4">
      <p class="text-xs font-semibold uppercase tracking-wider text-gray-400">Open</p>
      <p class="mt-1 text-2xl font-extrabold text-gray-900">{orders.length}</p>
    </div>
  </div>

  <!-- Menu health -->
  <h2 class="mb-3 text-xs font-bold uppercase tracking-widest text-gray-400">Menu</h2>
  <div class="mb-6 rounded-xl border border-gray-200 bg-white p-4">
    <div class="flex items-center gap-6">
      <div>
        <span class="text-xs text-gray-500">Available</span>
        <p class="text-lg font-bold text-green-600">{menuStats?.availableItems ?? '—'}</p>
      </div>
      <div>
        <span class="text-xs text-gray-500">Unavailable</span>
        <p class="text-lg font-bold text-red-600">{menuStats?.unavailableItems ?? '—'}</p>
      </div>
      <div>
        <span class="text-xs text-gray-500">Total items</span>
        <p class="text-lg font-bold text-gray-900">{menuStats?.totalItems ?? '—'}</p>
      </div>
      <a href="/admin/menu" class="ml-auto text-sm font-semibold text-fulala-red hover:underline">Manage →</a>
    </div>
  </div>

  <!-- Preview links -->
  <div class="flex gap-3">
    <a href="/menu" target="_blank" class="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600">
      👁️ Display menu <span class="opacity-50">↗</span>
    </a>
    <a href="/order" target="_blank" class="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-blue-300 hover:text-blue-600">
      🛒 Order page <span class="opacity-50">↗</span>
    </a>
  </div>
</div>
