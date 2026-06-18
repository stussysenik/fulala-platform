<script lang="ts">
  import { page } from '$app/stores';
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { api } from '$canonical/_generated/api';
  import { Button, Card, Badge } from '$lib/components/ui';
  import { fly, fade } from 'svelte/transition';

  // Get table code from URL
  const tableCode = $page.params.tableCode;

  // Convex client for mutations
  const client = useConvexClient();

  // Queries - use arrow function syntax for args
  const qrCodeQuery = useQuery(api.qrCodes.getByCode, () => (tableCode ? { code: tableCode } : 'skip'));
  const menuQuery = useQuery(api.menu.getFullMenu, () => ({}));

  // Session state
  let sessionId = $state<string | null>(null);

  // Record scan and open session on mount
  $effect(() => {
    if (tableCode) {
      client.mutation(api.tableSessions.openOnScan, { code: tableCode })
        .then((res) => {
          sessionId = res.sessionId;
        })
        .catch((err) => {
          console.error('Failed to open session:', err);
        });
    }
  });

  // Cart state
  interface CartItem {
    menuItemId: string;
    name: string;
    unitPrice: number;
    quantity: number;
    selectedOptions?: Record<string, string>;
    notes?: string;
  }

  let cart = $state<CartItem[]>([]);
  let activeCategory = $state('all');
  let showCart = $state(false);
  let customerName = $state('');
  let orderNotes = $state('');
  let submitting = $state(false);
  let orderSubmitted = $state(false);
  let orderNumber = $state('');
  let selectedTip = $state(10);
  // Captured at submit time, because `cart` is cleared once the order is sent —
  // the post-order bill must keep showing what was actually ordered.
  let submittedTotal = $state(0);

  const cartTotal = $derived(cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
  const cartCount = $derived(cart.reduce((sum, item) => sum + item.quantity, 0));

  // All money in this app is stored as integer cents (haléře). Always format
  // through czk() — never print a raw cents value, or you get "18900 Kč".
  function czk(cents: number): string {
    return (cents / 100).toLocaleString('cs-CZ') + ' Kč';
  }

  // Bump quantity of an item already in the cart (used by the cart drawer's +).
  function incrementCart(menuItemId: string) {
    const existing = cart.find((c) => c.menuItemId === menuItemId);
    if (existing) {
      existing.quantity += 1;
      cart = [...cart];
    }
  }

  const categories = $derived.by(() => {
    const data = menuQuery.data;
    if (!data) return [];
    return data.map(c => ({ _id: c._id, name: c.displayName || c.name, slug: c.name }));
  });

  const filteredMenuItems = $derived.by(() => {
    const data = menuQuery.data;
    if (!data) return [];
    if (activeCategory === 'all') return data.flatMap(c => c.items);
    return data.find(c => c.name === activeCategory)?.items || [];
  });

  function addToCart(item: any) {
    const existing = cart.find((c) => c.menuItemId === item._id);
    if (existing) {
      existing.quantity += 1;
      cart = [...cart];
    } else {
      cart = [
        ...cart,
        {
          menuItemId: item._id,
          name: item.name,
          unitPrice: item.price,
          quantity: 1,
        },
      ];
    }
  }

  function removeFromCart(menuItemId: string) {
    const existing = cart.find((c) => c.menuItemId === menuItemId);
    if (existing && existing.quantity > 1) {
      existing.quantity -= 1;
      cart = [...cart];
    } else {
      cart = cart.filter((c) => c.menuItemId !== menuItemId);
    }
  }

  function getCartQuantity(menuItemId: string): number {
    return cart.find((c) => c.menuItemId === menuItemId)?.quantity || 0;
  }

  async function submitOrder() {
    if (cart.length === 0 || !sessionId) return;

    submitting = true;

    try {
      const qrCode = qrCodeQuery.data;
      const result = await client.mutation(api.orders.placeOrder, {
        source: 'qr',
        fulfillment: 'dine-in',
        tableId: qrCode?.tableId || undefined,
        sessionId: sessionId as any,
        items: cart.map((item) => ({
          menuItemId: item.menuItemId as any,
          quantity: item.quantity,
          selectedOptions: item.selectedOptions,
          notes: item.notes,
        })),
        customerName: customerName || undefined,
        notes: orderNotes || undefined,
      });

      // PAYMENT SEAM: In dine-in QR flow, we often allow deferred counter payment
      await client.mutation(api.payments.capturePayment, {
        orderId: result.orderId,
        method: 'pay-at-counter',
        idempotencyKey: result.orderId
      });

      orderNumber = result.orderNumber;
      submittedTotal = cartTotal;
      orderSubmitted = true;
      cart = [];
      showCart = false;
    } catch (error) {
      console.error('Order failed:', error);
      alert((error as Error)?.message || 'Order failed');
    } finally {
      submitting = false;
    }
  }
</script>

<svelte:head>
  <title>{qrCodeQuery.data?.table?.name || 'Order'} - FULALA</title>
</svelte:head>

<main class="min-h-screen bg-[#FDFDFD] pb-24">
  <!-- Header -->
  <header class="sticky top-0 z-40 bg-white shadow-sm">
    <div class="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
      <div class="flex items-center gap-3">
        <span class="text-2xl">🥟</span>
        <div>
          <h1 class="font-heading text-xl text-fulala-red">FULALA</h1>
          {#if qrCodeQuery.data?.table}
            <p class="text-xs text-ink-black/60 font-bold">{qrCodeQuery.data.table.name}</p>
          {/if}
        </div>
      </div>

      <button
        class="relative rounded-full bg-fulala-red p-3 text-white"
        onclick={() => (showCart = true)}
      >
        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
        {#if cartCount > 0}
          <span class="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-soy-brown text-xs font-bold text-white">
            {cartCount}
          </span>
        {/if}
      </button>
    </div>
  </header>

  {#if orderSubmitted}
    <!-- Active Table Bill & Payment (Qerko style SDF) -->
    <div class="mx-auto max-w-md px-4 pt-8 pb-24">
      <div class="bg-white rounded-[2.5rem] shadow-[0_20px_60px_-15px_rgba(232,54,54,0.15)] p-8 flex flex-col items-center relative overflow-hidden">
        <!-- SDF smooth background accent -->
        <div class="absolute -top-24 -right-24 w-48 h-48 bg-fulala-red/5 rounded-full blur-3xl"></div>
        
        <div class="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-fulala-red/10 text-fulala-red">
          <svg class="h-10 w-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h2 class="font-display text-4xl text-fulala-red mb-2">Order Sent</h2>
        <p class="text-ink-black/60 font-medium mb-8">{qrCodeQuery.data?.table?.name || tableCode} • {orderNumber}</p>

        <!-- Bill Summary -->
        <div class="w-full bg-neutral-50 rounded-3xl p-6 mb-8">
          <div class="flex justify-between items-end mb-4">
            <span class="text-ink-black/60 font-medium">To Pay</span>
            <span class="font-display text-4xl text-ink-black">{czk(submittedTotal)}</span>
          </div>
          
          <!-- Tip Selector -->
          <div class="space-y-3 mt-6 border-t border-neutral-200/60 pt-6">
            <span class="text-sm font-bold text-ink-black/40 uppercase tracking-wider">Add Tip</span>
            <div class="flex gap-2">
              {#each [0, 10, 15, 20] as tip}
                <button 
                  class="flex-1 py-3 rounded-2xl font-bold transition-all {selectedTip === tip ? 'bg-fulala-red text-white shadow-md scale-105' : 'bg-white text-ink-black hover:bg-neutral-100 border border-neutral-100'}"
                  onclick={() => selectedTip = tip}
                >
                  {tip}%
                </button>
              {/each}
            </div>
          </div>
        </div>

        <!-- Payment Actions -->
        <div class="w-full space-y-3">
          <button class="w-full bg-ink-black text-white rounded-full py-4 font-bold text-lg flex items-center justify-center gap-2 hover:scale-[0.98] transition-transform shadow-xl">
            <!-- Apple Pay / Generic Pay Icon -->
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.39-2.1 1.39-1.6 0-2.23-.72-2.32-1.64H8.04c.1 1.7 1.36 2.66 2.86 2.97V19h2.34v-1.67c1.52-.29 2.72-1.16 2.73-2.77-.01-2.2-1.9-2.96-3.66-3.42z"/></svg>
            Pay {czk(Math.round(submittedTotal * (1 + selectedTip/100)))} (Stripe)
          </button>
          
          <button class="w-full bg-white border-2 border-fulala-red text-fulala-red rounded-full py-4 font-bold text-lg flex items-center justify-center gap-2 hover:bg-fulala-red/5 hover:scale-[0.98] transition-transform">
            Pay with Comgate
          </button>
        </div>

        <button class="mt-8 text-ink-black/40 font-medium hover:text-ink-black transition-colors" onclick={() => (orderSubmitted = false)}>
          Wait, I want to order more
        </button>
      </div>
    </div>
  {:else}
    <!-- Category Tabs -->
    <div class="sticky top-[60px] z-30 bg-white/80 backdrop-blur-xl px-4 py-4 border-b border-neutral-100">
      <div class="flex gap-2 overflow-x-auto hide-scrollbar">
        <button
          class="whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-bold transition-transform active:scale-95 {activeCategory === 'all' ? 'bg-fulala-red text-white shadow-md' : 'bg-neutral-100 text-ink-black hover:bg-neutral-200'}"
          onclick={() => (activeCategory = 'all')}
        >
          All
        </button>
        {#each categories as category}
          <button
            class="whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-bold transition-transform active:scale-95 {activeCategory === category.slug ? 'bg-fulala-red text-white shadow-md' : 'bg-neutral-100 text-ink-black hover:bg-neutral-200'}"
            onclick={() => (activeCategory = category.slug)}
          >
            {category.name}
          </button>
        {/each}
      </div>
    </div>

    <!-- Menu Items -->
    <div class="mx-auto max-w-4xl px-4 py-6">
      <div class="space-y-4">
        {#if menuQuery.isLoading || menuQuery.data === undefined}
          {#each Array(6) as _}
            <div class="animate-pulse rounded-3xl bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
              <div class="h-6 w-1/2 rounded bg-neutral-200"></div>
              <div class="mt-3 h-4 w-3/4 rounded bg-neutral-200"></div>
            </div>
          {/each}
        {:else}
          {#each filteredMenuItems as item}
            {@const qty = getCartQuantity(item._id)}
            <div
              class="flex items-center gap-4 rounded-3xl bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)]"
              transition:fly={{ y: 20, duration: 200 }}
            >
              {#if item.imageUrl}
                <img src={item.imageUrl} alt={item.name} class="h-20 w-20 rounded-2xl object-cover flex-shrink-0" />
              {/if}
              <div class="flex-1 pr-4 min-w-0">
                <h3 class="font-bold text-lg text-ink-black truncate">{item.name}</h3>
                {#if item.nameLocal}<p class="text-sm text-ink-black/50 truncate mt-1">{item.nameLocal}</p>{/if}
                <p class="mt-2 font-display text-xl text-fulala-red">{czk(item.price)}</p>
              </div>

              <div class="flex flex-col items-center gap-2">
                {#if qty > 0}
                  <div class="flex items-center bg-neutral-100 rounded-full p-1 shadow-inner">
                    <button
                      class="flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink-black shadow-sm font-bold active:scale-95 transition-transform"
                      onclick={() => removeFromCart(item._id)}
                    >
                      -
                    </button>
                    <span class="w-8 text-center font-bold text-ink-black">{qty}</span>
                    <button
                      class="flex h-10 w-10 items-center justify-center rounded-full bg-fulala-red text-white shadow-sm font-bold active:scale-95 transition-transform"
                      onclick={() => addToCart(item)}
                    >
                      +
                    </button>
                  </div>
                {:else}
                  <button
                    class="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-ink-black font-bold active:scale-95 transition-all hover:bg-fulala-red hover:text-white"
                    onclick={() => addToCart(item)}
                  >
                    +
                  </button>
                {/if}
              </div>
            </div>
          {/each}
        {/if}
      </div>
    </div>
  {/if}

  <!-- Cart Drawer -->
  {#if showCart}
    <div
      class="fixed inset-0 z-50 bg-black/50"
      transition:fade={{ duration: 200 }}
      onclick={() => (showCart = false)}
    ></div>

    <div
      class="fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-[2.5rem] bg-white p-6 pb-12 shadow-[0_-20px_60px_-15px_rgba(232,54,54,0.15)]"
      transition:fly={{ y: 300, duration: 300 }}
    >
      <div class="mb-6 flex items-center justify-between">
        <h2 class="font-display text-3xl text-fulala-red">Your Order</h2>
        <button
          class="rounded-full bg-neutral-100 p-3 hover:bg-neutral-200 transition-colors"
          onclick={() => (showCart = false)}
        >
          <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {#if cart.length === 0}
        <p class="py-12 text-center text-ink-black/40 font-medium">Your cart is empty</p>
      {:else}
        <div class="space-y-4">
          {#each cart as item}
            <div class="flex items-center justify-between rounded-2xl bg-neutral-50 p-4">
              <div>
                <p class="font-bold text-ink-black text-lg">{item.name}</p>
                <p class="text-sm text-ink-black/50">{czk(item.unitPrice)} each</p>
              </div>
              <div class="flex items-center gap-3">
                <button
                  class="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-sm font-bold text-ink-black hover:bg-neutral-100 transition-colors"
                  onclick={() => removeFromCart(item.menuItemId)}
                >
                  -
                </button>
                <span class="w-6 text-center font-bold text-ink-black">{item.quantity}</span>
                <button
                  class="flex h-8 w-8 items-center justify-center rounded-full bg-fulala-red text-white shadow-sm font-bold hover:bg-red-600 transition-colors"
                  onclick={() => incrementCart(item.menuItemId)}
                >
                  +
                </button>
              </div>
            </div>
          {/each}
        </div>

        <div class="mt-8 space-y-4">
          <input
            type="text"
            placeholder="Your name (optional)"
            class="w-full rounded-2xl border-2 border-neutral-100 bg-neutral-50 px-5 py-4 focus:border-fulala-red focus:outline-none transition-colors font-medium placeholder-ink-black/30"
            bind:value={customerName}
          />
          <textarea
            placeholder="Special requests..."
            class="w-full rounded-2xl border-2 border-neutral-100 bg-neutral-50 px-5 py-4 focus:border-fulala-red focus:outline-none transition-colors font-medium placeholder-ink-black/30"
            rows="2"
            bind:value={orderNotes}
          ></textarea>
        </div>

        <div class="mt-8 flex items-end justify-between font-bold">
          <span class="text-ink-black/50 uppercase tracking-wider text-sm">Total</span>
          <span class="font-display text-4xl text-fulala-red">{czk(cartTotal)}</span>
        </div>

        <button
          class="mt-8 w-full bg-fulala-red text-white rounded-full py-4 font-bold text-lg hover:scale-[0.98] transition-transform shadow-[0_8px_30px_rgba(232,54,54,0.3)] disabled:opacity-50 disabled:scale-100 flex justify-center items-center gap-2"
          disabled={submitting}
          onclick={submitOrder}
        >
          {#if submitting}
            <svg class="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
          {:else}
            Send Order to Kitchen
          {/if}
        </button>
      {/if}
    </div>
  {/if}

  <!-- Floating Cart Button (when cart has items) -->
  {#if cartCount > 0 && !showCart && !orderSubmitted}
    <div
      class="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-sm"
      transition:fly={{ y: 100, duration: 200 }}
    >
      <button
        class="flex w-full items-center justify-between rounded-full bg-fulala-red px-6 py-4 text-white shadow-[0_8px_30px_rgba(232,54,54,0.3)] active:scale-95 transition-transform"
        onclick={() => (showCart = true)}
      >
        <span class="flex items-center gap-3">
          <span class="flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm font-bold text-fulala-red">
            {cartCount}
          </span>
          <span class="font-bold tracking-wide">View Order</span>
        </span>
        <span class="font-display text-xl">{czk(cartTotal)}</span>
      </button>
    </div>
  {/if}
</main>
