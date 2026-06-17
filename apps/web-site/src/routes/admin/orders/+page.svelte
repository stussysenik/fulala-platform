<script lang="ts">
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { page } from '$app/stores';
  import { api } from '$canonical/_generated/api';
  import { AdminHeader } from '$lib/components/admin';
  import { Button, Card, Badge, Tabs, Dialog } from '$lib/components/ui';

  // Convex client for mutations
  const client = useConvexClient();

  // Queries
  const ordersQuery = useQuery(api.orders.listBoard, () => ({}));
  const orderStatsQuery = useQuery(api.orders.getStats, () => ({}));

  // State
  let activeTab = $state('all');

  // Deep-linkable live views: /admin/orders?status=ready jumps straight to a
  // filtered, real-time status board.
  $effect(() => {
    const s = $page.url.searchParams.get('status');
    if (s) activeTab = s;
  });
  let selectedOrder = $state<any>(null);
  let showOrderDetails = $state(false);

  const tabs = $derived(() => {
    const stats = orderStatsQuery.data;
    return [
      { id: 'all', label: 'Board' },
      { id: 'submitted', label: 'Submitted', badge: stats?.byStatus?.['submitted'] },
      { id: 'confirmed', label: 'Confirmed', badge: stats?.byStatus?.['confirmed'] },
      { id: 'preparing', label: 'Preparing', badge: stats?.byStatus?.['preparing'] },
      { id: 'ready', label: 'Ready', badge: stats?.byStatus?.['ready'] },
      { id: 'served', label: 'Served', badge: stats?.byStatus?.['served'] },
    ];
  });

  const filteredOrders = $derived(() => {
    const orders = ordersQuery.data;
    if (!orders) return [];
    if (activeTab === 'all') return orders;
    return orders.filter((o) => o.status === activeTab);
  });

  const statusColors: Record<string, 'warning' | 'info' | 'success' | 'danger' | 'default'> = {
    draft: 'default',
    submitted: 'warning',
    confirmed: 'info',
    preparing: 'info',
    ready: 'success',
    served: 'success',
    completed: 'default',
    cancelled: 'danger',
  };

  const nextStatus: Record<string, string> = {
    submitted: 'confirmed',
    confirmed: 'preparing',
    preparing: 'ready',
    ready: 'served',
    served: 'completed',
  };

  const nextLabels: Record<string, string> = {
    submitted: 'Confirm',
    confirmed: 'Start Preparing',
    preparing: 'Mark Ready',
    ready: 'Mark Served',
    served: 'Complete',
  };

  function viewOrder(order: any) {
    selectedOrder = order;
    showOrderDetails = true;
  }

  async function advanceStatus(order: any) {
    const next = nextStatus[order.status];
    if (next) {
      await client.mutation(api.orders.transitionOrder, {
        orderId: order._id,
        to: next as any,
        expectedVersion: order.stateVersion
      });
    }
  }

  async function cancelOrder(order: any) {
    const reason = prompt('Reason for cancellation:');
    if (!reason) return;
    await client.mutation(api.orders.transitionOrder, {
      orderId: order._id,
      to: 'cancelled',
      expectedVersion: order.stateVersion,
      reason
    });
    showOrderDetails = false;
    selectedOrder = null;
  }

  function formatTime(timestamp: number): string {
    return new Date(timestamp).toLocaleTimeString('cs-CZ', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function czk(cents: number): string {
    return (cents / 100).toLocaleString('cs-CZ') + ' Kč';
  }
</script>

<svelte:head>
  <title>Orders - FULALA Admin</title>
</svelte:head>

<AdminHeader
  title="Orders"
  subtitle="Manage incoming orders in real-time"
  breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Orders' }]}
/>

<!-- Stats -->
<div class="mb-6 grid gap-4 sm:grid-cols-4">
  <Card class="text-center">
    <p class="text-2xl font-bold text-neutral-900">{orderStatsQuery.data?.todayCount ?? 0}</p>
    <p class="text-sm text-neutral-500">Today's Orders</p>
  </Card>
  <Card class="text-center">
    <p class="text-2xl font-bold text-fulala-red">{orderStatsQuery.data?.activeCount ?? 0}</p>
    <p class="text-sm text-neutral-500">Active</p>
  </Card>
  <Card class="text-center">
    <p class="text-2xl font-bold text-green-600">{orderStatsQuery.data?.completedCount ?? 0}</p>
    <p class="text-sm text-neutral-500">Completed</p>
  </Card>
  <Card class="text-center">
    <p class="text-2xl font-bold text-neutral-900">{czk(orderStatsQuery.data?.revenueToday ?? 0)}</p>
    <p class="text-sm text-neutral-500">Revenue Today</p>
  </Card>
</div>

<!-- Tabs -->
<Tabs
  tabs={tabs()}
  bind:activeTab
  class="mb-6"
/>

<!-- Orders Grid -->
<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
  {#if ordersQuery.isLoading}
    {#each Array(6) as _}
      <Card>
        <div class="animate-pulse space-y-3">
          <div class="flex justify-between">
            <div class="h-5 w-20 rounded bg-neutral-200"></div>
            <div class="h-5 w-16 rounded bg-neutral-200"></div>
          </div>
          <div class="h-4 w-1/2 rounded bg-neutral-200"></div>
          <div class="h-8 w-full rounded bg-neutral-200"></div>
        </div>
      </Card>
    {/each}
  {:else if filteredOrders().length === 0}
    <div class="col-span-full">
      <Card class="py-12 text-center">
        <p class="text-neutral-500">No orders found</p>
      </Card>
    </div>
  {:else}
    {#each filteredOrders() as order (order._id)}
      <Card
        interactive
        onclick={() => viewOrder(order)}
        class="relative"
      >
        <div class="flex items-start justify-between">
          <div>
            <p class="font-bold text-neutral-900">{order.orderNumber}</p>
            <p class="text-sm text-neutral-500">{formatTime(order.createdAt)}</p>
          </div>
          <Badge variant={statusColors[order.status]}>
            {order.status}
          </Badge>
        </div>

        <div class="mt-3 space-y-1">
          {#each order.items.slice(0, 3) as item}
            <div class="flex justify-between text-sm">
              <span class="text-neutral-600">{item.quantity}x {item.nameSnapshot}</span>
              <span class="text-neutral-500">{czk(item.unitPrice * item.quantity)}</span>
            </div>
          {/each}
          {#if order.items.length > 3}
            <p class="text-sm text-neutral-400">+{order.items.length - 3} more items</p>
          {/if}
        </div>

        <div class="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3">
          <span class="font-bold text-neutral-900">{czk(order.total)}</span>
          {#if nextStatus[order.status]}
            <Button
              size="sm"
              onclick={(e) => { e.stopPropagation(); advanceStatus(order); }}
            >
              {nextLabels[order.status]}
            </Button>
          {/if}
        </div>
      </Card>
    {/each}
  {/if}
</div>

<!-- Order Details Dialog -->
<Dialog
  bind:open={showOrderDetails}
  title={selectedOrder?.orderNumber || 'Order Details'}
  size="lg"
>
  {#if selectedOrder}
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <Badge variant={statusColors[selectedOrder.status]} size="lg">
          {selectedOrder.status}
        </Badge>
        <div class="text-right">
          <p class="text-sm text-neutral-500">
            {new Date(selectedOrder.createdAt).toLocaleString('cs-CZ')}
          </p>
          {#if selectedOrder.scheduledFor}
            <p class="text-xs font-bold text-fulala-red mt-1">
              Vyzvednutí: {new Date(selectedOrder.scheduledFor).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' })}
            </p>
          {/if}
        </div>
      </div>

      {#if selectedOrder.customerName}
        <div class="rounded-lg bg-neutral-50 p-3">
          <p class="text-sm font-medium text-neutral-500">Customer</p>
          <p class="text-neutral-900">{selectedOrder.customerName}</p>
        </div>
      {/if}

      <div>
        <p class="mb-2 font-medium text-neutral-900">Items</p>
        <div class="space-y-2">
          {#each selectedOrder.items as item}
            <div class="flex items-center justify-between rounded-lg bg-neutral-50 p-3">
              <div>
                <p class="font-medium text-neutral-900">{item.quantity}x {item.nameSnapshot}</p>
                {#if item.selectedOptions}
                  <p class="text-xs text-neutral-500">{Object.values(item.selectedOptions).join(' · ')}</p>
                {/if}
                {#if item.notes}
                  <p class="text-sm text-neutral-500">{item.notes}</p>
                {/if}
              </div>
              <p class="font-medium text-neutral-900">{czk(item.unitPrice * item.quantity)}</p>
            </div>
          {/each}
        </div>
      </div>

      <div class="border-t border-neutral-200 pt-4">
        <div class="flex justify-between text-sm">
          <span class="text-neutral-500">Subtotal</span>
          <span>{czk(selectedOrder.subtotal)}</span>
        </div>
        <div class="flex justify-between text-sm">
          <span class="text-neutral-500">VAT ({selectedOrder.vatRate * 100}%)</span>
          <span>{czk(selectedOrder.tax)}</span>
        </div>
        <div class="mt-2 flex justify-between text-lg font-bold">
          <div class="flex items-center gap-2">
            <span>Total</span>
            <Badge variant={selectedOrder.settled ? 'success' : 'warning'}>
              {selectedOrder.settled ? 'PAID' : 'UNPAID'}
            </Badge>
          </div>
          <span>{czk(selectedOrder.total)}</span>
        </div>
      </div>

      {#if selectedOrder.notes}
        <div class="rounded-lg bg-yellow-50 p-3">
          <p class="text-sm font-medium text-yellow-800">Notes</p>
          <p class="text-yellow-700">{selectedOrder.notes}</p>
        </div>
      {/if}
    </div>
  {/if}

  {#snippet footer()}
    {#if selectedOrder && !['completed', 'cancelled'].includes(selectedOrder.status)}
      <Button variant="danger" onclick={() => selectedOrder && cancelOrder(selectedOrder)}>
        Cancel Order
      </Button>
    {/if}
    <Button variant="ghost" onclick={() => (showOrderDetails = false)}>Close</Button>
    {#if selectedOrder && nextStatus[selectedOrder.status]}
      <Button onclick={() => selectedOrder && advanceStatus(selectedOrder)}>
        {nextLabels[selectedOrder.status]}
      </Button>
    {/if}
  {/snippet}
</Dialog>
