<script lang="ts">
  import { browser } from '$app/environment';
  import { useQuery, useConvexClient } from 'convex-svelte';
  import QRCode from 'qrcode';
  import { env as publicEnv } from '$env/dynamic/public';
  import { api } from '$convex/_generated/api';

  const client = useConvexClient();
  const floorsQ = browser ? useQuery(api.tables.listFloors) : null;
  const tablesQ = browser ? useQuery(api.tables.listTables) : null;
  const codesQ = browser ? useQuery(api.qrCodes.listActive) : null;

  let floors = $derived(floorsQ?.data ?? []);
  let tables = $derived(tablesQ?.data ?? []);
  let codes = $derived(codesQ?.data ?? []);
  let codeByTable = $derived(new Map(codes.map((c: any) => [c.tableId as string, c])));

  const qrBase = (browser && (publicEnv.PUBLIC_QR_BASE_URL || location.origin)) || '';
  let qrSvgs: Record<string, string> = $state({});

  async function genQr(token: string) {
    const url = `${qrBase}/t/${token}`;
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, width: 150 });
    qrSvgs = { ...qrSvgs, [token]: svg };
  }
  $effect(() => { if (browser) for (const c of codes) { const t = (c as any).token; if (t && !qrSvgs[t]) genQr(t); } });

  let busy = false;
  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    try { await fn(); } finally { busy = false; }
  }

  function tablesOnFloor(floorId: string) {
    return tables.filter((t) => t.floorId === floorId);
  }
</script>

<svelte:head><title>QR Codes — FULALA Admin</title></svelte:head>

<div class="max-w-6xl">
  <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold text-neutral-900">QR Codes</h1>
      <p class="text-sm text-neutral-500 mt-1">
        {tables.length} tables · {codes.length} active codes · pointing to <code class="text-xs bg-neutral-100 px-1.5 py-0.5 rounded">{qrBase}/t/…</code>
      </p>
    </div>
    <div class="flex gap-2">
      {#if floors.length === 0}
        <button class="btn" disabled={busy} on:click={() => act(() => client.mutation(api.tables.seedSeating, {}))}>Seed floors & tables</button>
      {/if}
      <button class="btn" disabled={busy} on:click={() => act(() => client.mutation(api.qrCodes.bulkGenerate, {}))}>Generate missing</button>
      <button class="btn-ghost" on:click={() => window.print()}>Print sheet</button>
    </div>
  </header>

  {#each floors as floor (floor._id)}
    <section class="mb-8">
      <h2 class="text-lg font-semibold text-neutral-800 mb-3">
        {floor.name} <span class="text-neutral-400 font-normal">· {tablesOnFloor(floor._id).length} tables</span>
      </h2>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {#each tablesOnFloor(floor._id) as table (table._id)}
          {@const code = codeByTable.get(table._id)}
          <div class="border border-neutral-200 rounded-xl p-3 flex flex-col items-center gap-2 text-center">
            <span class="text-lg font-bold text-neutral-900">{table.label}</span>
            <span class="text-xs text-neutral-500">Cap. {table.capacity}</span>

            <div class="qr-box">
              {#if code && qrSvgs[code.token]}
                {@html qrSvgs[code.token]}
              {:else}
                <div class="qr-empty">No QR</div>
              {/if}
            </div>

            {#if code}
              <span class="text-xs text-neutral-400">v{code.version} · {code.scansCount} scans</span>
              <div class="flex gap-1.5">
                <button class="btn-sm" disabled={busy} on:click={() => act(() => client.mutation(api.qrCodes.rotate, { tableId: table._id }))}>Rotate</button>
                <button class="btn-sm btn-danger" disabled={busy} on:click={() => act(() => client.mutation(api.qrCodes.deactivate, { qrCodeId: code._id }))}>Off</button>
              </div>
            {:else}
              <button class="btn-sm btn-primary" disabled={busy} on:click={() => act(() => client.mutation(api.qrCodes.generateForTable, { tableId: table._id }))}>Generate</button>
            {/if}
          </div>
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .btn { padding: 0.5rem 0.85rem; border: 1px solid #e5e5e5; border-radius: 0.5rem; background: #1a1a1a; color: #fff; font-size: 0.8125rem; font-weight: 500; cursor: pointer; }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-ghost { padding: 0.5rem 0.85rem; border: 1px solid #e5e5e5; border-radius: 0.5rem; background: #fff; color: #1a1a1a; font-size: 0.8125rem; font-weight: 500; cursor: pointer; }
  .btn-sm { padding: 0.35rem 0.6rem; font-size: 0.75rem; border: 1px solid #e5e5e5; border-radius: 0.375rem; background: #fff; cursor: pointer; }
  .btn-sm:hover { background: #f5f5f5; }
  .btn-primary { background: #1a1a1a; color: #fff; border-color: #1a1a1a; }
  .btn-primary:hover { background: #333; }
  .btn-danger { color: #dc2626; border-color: #fca5a5; }
  .qr-box { display: grid; place-items: center; min-height: 120px; }
  .qr-box :global(svg) { width: 100%; max-width: 120px; height: auto; }
  .qr-empty { height: 120px; display: grid; place-items: center; border: 1px dashed #e5e5e5; border-radius: 0.5rem; width: 100%; font-size: 0.75rem; color: #999; }

  @media print {
    .btn, .btn-ghost, .btn-sm { display: none !important; }
  }
</style>
