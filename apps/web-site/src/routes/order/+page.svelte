<script lang="ts">
  /**
   * Self-order surface (`/order`) — public, table-agnostic ordering, in the nav
   * between Menu and Rezervace. Served entirely by the CANONICAL backend
   * (`packages/backend`) via the `$canonical` alias.
   *
   * TEACHING NOTES
   * • One backend: every call targets the domain-driven canonical deployment, not
   *   web-site's legacy shadow backend — this is the centralization in action.
   * • Convex is real-time by default: `useQuery` is a live websocket subscription;
   *   an admin menu/flag edit re-renders this page with no polling, no rxjs.
   * • Money is integer haléř (Cents). We divide by 100 only at render. 4500 = 45 Kč.
   * • Server is authoritative on price AND options: `placeOrder` re-reads each item,
   *   re-validates options, recomputes VAT (12% incl). The cart is a display mirror.
   * • Payment seam: the payment step emits an intent; "Pay online" is wired to the
   *   `online-payments` stub (`payments.capturePayment`) by the follow-up agent —
   *   the UI never knows the provider. Tip rides the capture amount, not a menu line.
   * • Pre-order: an optional `scheduledFor` (epoch ms), guarded ≥ 15 min ahead.
   */
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { api } from '$canonical/_generated/api';
  import { Button, Card } from '$lib/components/ui';
  import { getT } from '$lib/i18n/store.svelte';
  import { fly, fade, scale } from 'svelte/transition';

  const t = $derived(getT());
  const client = useConvexClient();

  const menuQuery = useQuery(api.menu.getFullMenu, () => ({}));
  const orderingQuery = useQuery(api.settings.getOrderingEnabled, () => ({}));
  const orderingEnabled = $derived(orderingQuery.data === true);

  // ── Cart ───────────────────────────────────────────────────────────────────
  interface CartLine {
    key: string;
    menuItemId: string;
    name: string;
    unitPrice: number; // haléř
    quantity: number;
    selectedOptions: Record<string, string>;
  }

  let cart = $state<CartLine[]>([]);
  let optionChoices = $state<Record<string, Record<string, string>>>({});

  // Checkout flow
  type Sheet = 'closed' | 'cart' | 'checkout';
  let sheet = $state<Sheet>('closed');
  let payMethod = $state<'online' | 'counter'>('online');
  let tipPct = $state<0 | 10 | 15>(10);
  let scheduleOffsetMin = $state<0 | 30 | 60 | 120>(0); // 0 = ASAP
  let customerName = $state('');
  let orderNotes = $state('');
  let submitting = $state(false);
  let placed = $state<{ orderNumber: string; total: number; method: 'online' | 'counter'; scheduledFor: number | null } | null>(null);

  const cartTotal = $derived(cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  const cartCount = $derived(cart.reduce((s, l) => s + l.quantity, 0));
  const tipCents = $derived(Math.round((cartTotal * tipPct) / 100));
  const grandTotal = $derived(cartTotal + tipCents);

  function czk(cents: number): string {
    return (cents / 100).toLocaleString('cs-CZ') + ' Kč';
  }

  const SCHEDULE_LABELS: Record<number, string> = { 0: 'Co nejdříve', 30: 'Za 30 min', 60: 'Za 1 hod', 120: 'Za 2 hod' };

  function timeLabel(ms: number | null): string {
    if (!ms) return 'Co nejdříve';
    return new Date(ms).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
  }

  type MenuItem = NonNullable<typeof menuQuery.data>[number]['items'][number];

  function choiceFor(item: MenuItem): Record<string, string> {
    const groups = (item.optionGroups ?? []) as Array<{ key: string; values: string[] }>;
    const current = optionChoices[item._id] ?? {};
    const filled: Record<string, string> = {};
    for (const g of groups) filled[g.key] = current[g.key] ?? g.values[0];
    return filled;
  }

  function addToCart(item: MenuItem) {
    const selected = choiceFor(item);
    const key = item._id + '|' + JSON.stringify(selected);
    const existing = cart.find((l) => l.key === key);
    if (existing) {
      existing.quantity += 1;
      cart = [...cart];
    } else {
      cart = [...cart, { key, menuItemId: item._id, name: item.name, unitPrice: item.price, quantity: 1, selectedOptions: selected }];
    }
    flashCart();
  }

  function bumpLine(key: string, delta: number) {
    const line = cart.find((l) => l.key === key);
    if (!line) return;
    line.quantity += delta;
    cart = line.quantity <= 0 ? cart.filter((l) => l.key !== key) : [...cart];
  }

  // Tiny pulse on the floating cart when an item lands — the bolt-style feedback.
  let cartPulse = $state(false);
  function flashCart() {
    cartPulse = true;
    setTimeout(() => (cartPulse = false), 280);
  }

  function optionSummary(opts: Record<string, string>): string {
    return Object.values(opts ?? {}).join(' · ');
  }

  async function placeOrder() {
    if (cart.length === 0 || submitting) return;
    submitting = true;
    const scheduledFor = scheduleOffsetMin === 0 ? undefined : Date.now() + scheduleOffsetMin * 60_000;
    try {
      const result = await client.mutation(api.orders.placeOrder, {
        source: 'online',
        fulfillment: 'takeout',
        items: cart.map((l) => ({
          menuItemId: l.menuItemId as any,
          quantity: l.quantity,
          selectedOptions: Object.keys(l.selectedOptions).length ? l.selectedOptions : undefined
        })),
        customerName: customerName || undefined,
        notes: orderNotes || undefined,
        scheduledFor
      });

      placed = { orderNumber: result.orderNumber, total: grandTotal, method: payMethod, scheduledFor: scheduledFor ?? null };

      // PAYMENT SEAM: Wire the order to the settlement flow.
      await client.mutation(api.payments.capturePayment, {
        orderId: result.orderId,
        method: payMethod === 'online' ? 'paid' : 'pay-at-counter',
        idempotencyKey: result.orderId, // Stable key for this placement
        amount: grandTotal
      });

      cart = [];
      sheet = 'closed';
    } catch (err) {
      console.error('placeOrder failed:', err);
      alert((err as Error)?.message ?? 'Objednávku se nepodařilo odeslat.');
    } finally {
      submitting = false;
    }
  }

  function startNewOrder() {
    placed = null;
    customerName = '';
    orderNotes = '';
    tipPct = 10;
    scheduleOffsetMin = 0;
    payMethod = 'online';
  }
</script>

<svelte:head>
  <title>{t.navOrder} | FULALA</title>
</svelte:head>

<section class="order-shell min-h-[calc(100vh-80px)] bg-tiger-orange/30 pb-32">
  <!-- Hero with bolt-style animated steam over a dumpling mark -->
  <header class="relative px-4 pt-16 pb-8 text-center overflow-hidden">
    <svg class="hero-mark mx-auto mb-2" width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">
      <g class="steam" fill="none" stroke="#E83636" stroke-width="2.5" stroke-linecap="round" opacity="0.55">
        <path class="s1" d="M34 24 C30 18, 38 14, 34 8" />
        <path class="s2" d="M42 24 C38 17, 47 13, 42 6" />
        <path class="s3" d="M50 24 C46 18, 54 14, 50 8" />
      </g>
      <ellipse cx="42" cy="52" rx="26" ry="20" fill="#fff" stroke="#E83636" stroke-width="3" />
      <path d="M20 50 q22 16 44 0" fill="none" stroke="#E83636" stroke-width="2.5" opacity="0.5" />
      <circle class="pleat" cx="42" cy="34" r="3.5" fill="#E83636" />
    </svg>
    <h1 class="font-heading text-5xl md:text-6xl text-fulala-red">{t.navOrder}</h1>
    <p class="mt-3 text-soy-brown/80">Vyberte si a objednejte — připravíme to čerstvé.</p>
  </header>

  <div class="mx-auto max-w-4xl px-4">
    {#if placed}
      <!-- Confirmation -->
      <div in:scale={{ start: 0.96, duration: 250 }}>
        <Card variant="elevated" padding="lg">
          <div class="text-center py-6">
            <svg class="check mx-auto mb-3" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="30" fill="none" stroke="#E83636" stroke-width="3" class="check-ring" />
              <path d="M20 33 l9 9 l16 -19" fill="none" stroke="#E83636" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" class="check-tick" />
            </svg>
            <h2 class="font-heading text-3xl text-fulala-red">Objednávka odeslána</h2>
            <p class="mt-2 text-soy-brown">Číslo objednávky <strong>{placed.orderNumber}</strong></p>
            <p class="mt-1 text-2xl font-semibold text-soy-brown">{czk(placed.total)}</p>
            <p class="mt-2 text-sm text-soy-brown/70">
              {placed.method === 'online' ? 'Platba online (dokončí se v dalším kroku)' : 'Zaplatíte u pultu'}
              · Vyzvednutí: {timeLabel(placed.scheduledFor)}
            </p>
            <p class="mt-1 text-xs text-soy-brown/50">Kuchyně ji už vidí naživo.</p>
            <div class="mt-6">
              <Button variant="secondary" onclick={startNewOrder}>Nová objednávka</Button>
            </div>
          </div>
        </Card>
      </div>
    {:else if menuQuery.isLoading || menuQuery.data === undefined}
      <p class="text-center text-soy-brown/70 py-16">Načítám menu…</p>
    {:else if menuQuery.error}
      <p class="text-center text-red-700 py-16">Menu se nepodařilo načíst.</p>
    {:else if menuQuery.data.length === 0}
      <p class="text-center text-soy-brown/70 py-16">Menu je zatím prázdné.</p>
    {:else}
      {#if !orderingEnabled}
        <div class="mb-6 rounded-lg border border-fulala-red/30 bg-white/70 px-4 py-3 text-center text-sm text-soy-brown">
          Objednávky jsou momentálně pozastavené — můžete si menu prohlédnout.
        </div>
      {/if}

      {#each menuQuery.data as category (category._id)}
        {#if category.items.length > 0}
          <h2 class="font-heading text-2xl text-soy-brown mt-8 mb-4">{category.displayName ?? category.name}</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            {#each category.items as item (item._id)}
              {@const groups = (item.optionGroups ?? [])}
              <Card variant="outlined" padding="md">
                <div class="flex gap-3">
                  {#if item.imageUrl}
                    <img src={item.imageUrl} alt={item.name} class="h-20 w-20 rounded-lg object-cover flex-shrink-0" />
                  {/if}
                  <div class="flex-1 min-w-0">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <p class="font-semibold text-soy-brown truncate">{item.name}</p>
                        {#if item.nameLocal}<p class="text-sm text-soy-brown/60 truncate">{item.nameLocal}</p>{/if}
                      </div>
                      <span class="font-semibold text-fulala-red whitespace-nowrap">{czk(item.price)}</span>
                    </div>

                    {#each groups as group (group.key)}
                      <label class="mt-2 block text-xs text-soy-brown/70">
                        {group.key}{group.required ? ' *' : ''}
                        <select
                          class="mt-1 block w-full rounded-lg border border-neutral-300 px-2 py-1.5 text-sm text-soy-brown focus:border-fulala-red focus:outline-none"
                          value={(optionChoices[item._id]?.[group.key]) ?? group.values[0]}
                          onchange={(e) => { optionChoices[item._id] = { ...(optionChoices[item._id] ?? {}), [group.key]: (e.currentTarget as HTMLSelectElement).value }; }}
                        >
                          {#each group.values as val}<option value={val}>{val}</option>{/each}
                        </select>
                      </label>
                    {/each}

                    <div class="mt-3">
                      <Button variant="primary" size="sm" disabled={!orderingEnabled} onclick={() => addToCart(item)}>+ Přidat</Button>
                    </div>
                  </div>
                </div>
              </Card>
            {/each}
          </div>
        {/if}
      {/each}
    {/if}
  </div>
</section>

<!-- Floating cart button -->
{#if cartCount > 0 && sheet === 'closed' && !placed}
  <button
    class="cart-fab fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-full bg-fulala-red px-6 py-3 text-white shadow-lg"
    class:pulse={cartPulse}
    onclick={() => (sheet = 'cart')}
    transition:fly={{ y: 60, duration: 200 }}
  >
    <span class="flex h-7 w-7 items-center justify-center rounded-full bg-white text-sm font-bold text-fulala-red">{cartCount}</span>
    <span class="font-semibold">Košík</span>
    <span class="opacity-70">·</span>
    <span class="font-semibold">{czk(cartTotal)}</span>
  </button>
{/if}

<!-- Cart / checkout sheet -->
{#if sheet !== 'closed'}
  <div class="fixed inset-0 z-50 bg-black/40" onclick={() => (sheet = 'closed')} transition:fade={{ duration: 150 }} role="presentation"></div>
  <div class="sheet fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg rounded-t-3xl bg-white p-6 shadow-2xl" transition:fly={{ y: 320, duration: 260 }}>
    {#if sheet === 'cart'}
      <h2 class="font-heading text-2xl text-soy-brown mb-4">Váš košík</h2>
      {#if cart.length === 0}
        <p class="text-soy-brown/60 py-6 text-center">Košík je prázdný.</p>
      {:else}
        <div class="space-y-3 max-h-[42vh] overflow-y-auto">
          {#each cart as line (line.key)}
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="font-medium text-soy-brown truncate">{line.name}</p>
                {#if optionSummary(line.selectedOptions)}<p class="text-xs text-soy-brown/60">{optionSummary(line.selectedOptions)}</p>{/if}
              </div>
              <div class="flex items-center gap-2">
                <button class="qty" onclick={() => bumpLine(line.key, -1)} aria-label="Méně">−</button>
                <span class="w-5 text-center text-sm">{line.quantity}</span>
                <button class="qty" onclick={() => bumpLine(line.key, 1)} aria-label="Více">+</button>
                <span class="w-20 text-right text-sm font-semibold text-soy-brown">{czk(line.unitPrice * line.quantity)}</span>
              </div>
            </div>
          {/each}
        </div>
        <div class="mt-4 flex items-center justify-between text-lg font-semibold text-soy-brown border-t border-neutral-200 pt-4">
          <span>Mezisoučet</span><span>{czk(cartTotal)}</span>
        </div>
        <div class="mt-4">
          <Button variant="primary" fullWidth disabled={!orderingEnabled} onclick={() => (sheet = 'checkout')}>Pokračovat k platbě</Button>
        </div>
      {/if}
    {:else}
      <!-- Checkout: pre-order time + payment method + tip -->
      <button class="text-sm text-soy-brown/60 mb-3" onclick={() => (sheet = 'cart')}>← Zpět do košíku</button>
      <h2 class="font-heading text-2xl text-soy-brown mb-4">Platba</h2>

      <p class="text-xs font-medium uppercase tracking-wide text-soy-brown/60 mb-2">Kdy si přejete vyzvednout?</p>
      <div class="grid grid-cols-4 gap-2 mb-4">
        {#each [0, 30, 60, 120] as off}
          <button class="chip" class:chip-on={scheduleOffsetMin === off} onclick={() => (scheduleOffsetMin = off as any)}>
            {SCHEDULE_LABELS[off]}
          </button>
        {/each}
      </div>

      <p class="text-xs font-medium uppercase tracking-wide text-soy-brown/60 mb-2">Způsob platby</p>
      <div class="grid grid-cols-2 gap-2 mb-4">
        <button class="chip" class:chip-on={payMethod === 'online'} onclick={() => (payMethod = 'online')}>Zaplatit online</button>
        <button class="chip" class:chip-on={payMethod === 'counter'} onclick={() => (payMethod = 'counter')}>Zaplatit u pultu</button>
      </div>

      <p class="text-xs font-medium uppercase tracking-wide text-soy-brown/60 mb-2">Spropitné</p>
      <div class="grid grid-cols-3 gap-2 mb-4">
        {#each [0, 10, 15] as p}
          <button class="chip" class:chip-on={tipPct === p} onclick={() => (tipPct = p as any)}>{p === 0 ? 'Žádné' : p + ' %'}</button>
        {/each}
      </div>

      <input class="field mb-2" placeholder="Jméno (nepovinné)" bind:value={customerName} />
      <textarea class="field mb-4" placeholder="Poznámka ke kuchyni (nepovinné)" rows="2" bind:value={orderNotes}></textarea>

      <div class="space-y-1 text-sm text-soy-brown border-t border-neutral-200 pt-3">
        <div class="flex justify-between"><span>Mezisoučet</span><span>{czk(cartTotal)}</span></div>
        {#if tipCents > 0}<div class="flex justify-between"><span>Spropitné</span><span>{czk(tipCents)}</span></div>{/if}
        <div class="flex justify-between text-lg font-semibold pt-1"><span>Celkem</span><span>{czk(grandTotal)}</span></div>
      </div>

      {#if payMethod === 'online'}
        <p class="mt-2 text-xs text-soy-brown/50">Platební brána je ve vývoji (stub) — objednávka se odešle a platba se dokončí v navazujícím kroku.</p>
      {/if}

      <div class="mt-4">
        <Button variant="primary" fullWidth loading={submitting} disabled={!orderingEnabled} onclick={placeOrder}>
          {payMethod === 'online' ? 'Zaplatit ' + czk(grandTotal) : 'Odeslat objednávku'}
        </Button>
      </div>
    {/if}
  </div>
{/if}

<style>
  /* Bolt-style motion — tasteful, fast, and disabled under reduced-motion. */
  .hero-mark .steam path { stroke-dasharray: 40; animation: rise 2.4s ease-in-out infinite; }
  .hero-mark .steam .s2 { animation-delay: 0.4s; }
  .hero-mark .steam .s3 { animation-delay: 0.8s; }
  .hero-mark .pleat { animation: bob 2.4s ease-in-out infinite; transform-origin: center; }
  @keyframes rise { 0% { opacity: 0; stroke-dashoffset: 40; } 40% { opacity: 0.6; } 100% { opacity: 0; stroke-dashoffset: -10; } }
  @keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }

  .cart-fab { transition: transform 0.18s ease, box-shadow 0.18s ease; }
  .cart-fab:hover { transform: translateX(-50%) scale(1.04); }
  .cart-fab.pulse { animation: pop 0.28s ease; }
  @keyframes pop { 0% { transform: translateX(-50%) scale(1); } 50% { transform: translateX(-50%) scale(1.12); } 100% { transform: translateX(-50%) scale(1); } }

  .check-ring { stroke-dasharray: 190; stroke-dashoffset: 190; animation: draw 0.5s ease forwards; }
  .check-tick { stroke-dasharray: 50; stroke-dashoffset: 50; animation: draw 0.4s ease 0.35s forwards; }
  @keyframes draw { to { stroke-dashoffset: 0; } }

  .qty { height: 1.75rem; width: 1.75rem; border-radius: 9999px; background: #f5f5f4; color: #6B3900; transition: background 0.15s ease; }
  .qty:hover { background: #e7e5e4; }

  .chip {
    border: 1px solid #d6d3d1; border-radius: 0.6rem; padding: 0.5rem 0.25rem; font-size: 0.8rem;
    color: #6B3900; background: #fff; transition: all 0.15s ease;
  }
  .chip:hover { border-color: #E83636; }
  .chip-on { background: #E83636; border-color: #E83636; color: #fff; }

  .field {
    width: 100%; border: 1px solid #d6d3d1; border-radius: 0.5rem; padding: 0.5rem 0.75rem; font-size: 0.875rem;
  }
  .field:focus { outline: none; border-color: #E83636; }

  @media (prefers-reduced-motion: reduce) {
    .hero-mark .steam path, .hero-mark .pleat, .cart-fab, .cart-fab.pulse,
    .check-ring, .check-tick { animation: none !important; transition: none !important; }
    .check-ring, .check-tick { stroke-dashoffset: 0; }
  }
</style>
