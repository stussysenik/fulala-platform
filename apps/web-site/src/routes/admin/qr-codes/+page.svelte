<script lang="ts">
  import { browser } from '$app/environment';
  import { useQuery, useConvexClient } from 'convex-svelte';
  import QRCode from 'qrcode';
  import { env as publicEnv } from '$env/dynamic/public';
  import { api } from '$convex/_generated/api';
  import type { Id } from '$convex/_generated/dataModel';

  const client = useConvexClient();

  // Read the admin session token set by the login action. Auth-gated
  // mutations (generate/rotate/deactivate) require it — the server re-validates
  // with requireRole. Mirrors web-menu's useAdminMutation token injection.
  function token(): string {
    if (!browser) return '';
    const match = document.cookie.match(/fulala_admin_session=([^;]+)/);
    if (!match) return '';
    try { return JSON.parse(decodeURIComponent(match[1]))?.token ?? ''; } catch { return ''; }
  }

  const floorsQ = browser ? useQuery(api.tables.listFloors) : null;
  const tablesQ = browser ? useQuery(api.tables.listTables) : null;
  const codesQ = browser ? useQuery(api.qrCodes.listActive) : null;
  const sessionsQ = browser ? useQuery(api.seating.listOpenSessions) : null;
  const statsQ = browser ? useQuery(api.orders.tableOrderStats) : null;

  let floors = $derived(floorsQ?.data ?? []);
  let tables = $derived(tablesQ?.data ?? []);
  let codes = $derived(codesQ?.data ?? []);
  let openSessions = $derived(sessionsQ?.data ?? []);
  let stats = $derived(statsQ?.data ?? []);

  let codeByTable = $derived(new Map(codes.map((c) => [c.tableId as string, c])));
  let openByTable = $derived(new Map(openSessions.map((s) => [s.tableId as string, s])));
  let statsByTable = $derived(new Map(stats.map((s) => [s.tableId as string, s])));

  // ── LAN-IP so QR codes encode a phone-reachable URL ──────────────────────
  // The guest's phone opens the QR URL in its browser, which then talks to
  // Convex directly. localhost/127.0.0.1 is unreachable from the phone, so in
  // local dev we swap in the laptop's LAN IP. Production uses PUBLIC_QR_BASE_URL
  // (the canonical menu.fulala.cz).
  //
  // Primary source: __LAN_IP__, computed by vite.config.ts from the OS routing
  // table at server start (deterministic, no browser dependency). WebRTC STUN is
  // the fallback for environments where the define isn't injected.
  const injectedLanIp = (globalThis as Record<string, unknown>).__LAN_IP__ as string || '';
  let lanIp = $state('');
  async function detectLanIp(): Promise<string> {
    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      pc.createDataChannel('');
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      return new Promise((resolve) => {
        pc.onicecandidate = (e) => {
          if (!e.candidate) { resolve(''); return; }
          const m = /([0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3})/.exec(e.candidate.candidate);
          if (m && !m[1].startsWith('0.') && m[1] !== '127.0.0.1') { resolve(m[1]); pc.close(); }
        };
        setTimeout(() => { resolve(''); pc.close(); }, 1000);
      });
    } catch { return ''; }
  }

  // The ordering flow (/t/[token]) lives on web-menu. QR codes MUST always
  // encode web-menu's origin — never web-site's — or the scanned URL 404s.
  // Local dev: LAN IP (phone-reachable) on web-menu's port.
  // Production: the canonical menu origin (PUBLIC_QR_BASE_URL).
  const orderingPort = 5173;
  const explicitBase = publicEnv.PUBLIC_QR_BASE_URL || '';
  const isLocalhost = browser && (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
  const devOrigin = injectedLanIp || (browser ? lanIp : '');
  let qrBase = $derived(
    explicitBase ||
    (isLocalhost ? `http://${devOrigin || 'localhost'}:${orderingPort}` : (browser ? location.origin : '')),
  );
  $effect(() => { if (browser && isLocalhost && !injectedLanIp && !lanIp) detectLanIp().then((ip) => { lanIp = ip; }); });

  let qrSvgs: Record<string, string> = $state({});
  // When the base URL changes (e.g. LAN IP resolves from localhost), drop the
  // cached SVGs so they regenerate with the new, phone-reachable origin —
  // otherwise stale localhost codes persist and scanning from a phone fails.
  $effect(() => { qrBase; qrSvgs = {}; });
  async function genQr(token: string) {
    const url = `${qrBase}/t/${token}`;
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, width: 150 });
    qrSvgs = { ...qrSvgs, [token]: svg };
  }
  $effect(() => {
    if (browser && qrBase) for (const c of codes) {
      if (c.token && !qrSvgs[c.token]) genQr(c.token);
    }
  });

  // ── Provisioning actions ───────────────────────────────────────────────────
  let busy = false;
  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    try { await fn(); } finally { busy = false; }
  }
  const genOne = (tableId: Id<'tables'>) => act(() => client.mutation(api.qrCodes.generateForTable, { tableId, token: token() }));
  const rotateOne = (tableId: Id<'tables'>) => act(() => client.mutation(api.qrCodes.rotate, { tableId, token: token() }));
  const offOne = (qrCodeId: Id<'qrCodes'>) => act(() => client.mutation(api.qrCodes.deactivate, { qrCodeId, token: token() }));
  const genAll = () => act(() => client.mutation(api.qrCodes.bulkGenerate, { token: token() }));

  function tablesOnFloor(floorId: string) {
    return tables.filter((t) => t.floorId === floorId);
  }
  const totalActive = codes.length;
  const totalTables = tables.length;
  const missing = totalTables - totalActive;

  function fmt(n: number) { return (n / 100).toFixed(2) + ' Kč'; }
</script>

<svelte:head><title>QR Codes — FULALA Admin</title></svelte:head>

<div class="max-w-6xl">
  <!-- ── Header ──────────────────────────────────────────────────────────── -->
  <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold text-neutral-900">QR Codes</h1>
      <p class="text-sm text-neutral-500 mt-1">
        {totalTables} tables · {totalActive} active codes{#if missing > 0} · <span class="text-amber-600 font-medium">{missing} without a code</span>{/if}
      </p>
      <p class="text-sm text-neutral-500">
        Codes point to <code class="text-xs bg-neutral-100 px-1.5 py-0.5 rounded">{qrBase}/t/…</code>
      </p>
      {#if isLocalhost && devOrigin}
        <p class="dev-hint">📱 Dev mode: QR codes point to <strong>http://{devOrigin}:{orderingPort}</strong> — scan from any phone on this WiFi.</p>
      {:else if isLocalhost}
        <p class="dev-hint warn">📱 No LAN IP — QR codes point to localhost, which a phone cannot reach. Connect this machine to WiFi.</p>
      {/if}
    </div>
    <div class="flex gap-2">
      <button class="btn" disabled={busy} on:click={genAll}>Generate missing ({missing})</button>
      <button class="btn-ghost" on:click={() => window.print()}>Print sheet</button>
    </div>
  </header>

  <!-- ── Floor grids ─────────────────────────────────────────────────────── -->
  {#each floors as floor (floor._id)}
    {@const ft = tablesOnFloor(floor._id)}
    <section class="mb-8">
      <h2 class="text-lg font-semibold text-neutral-800 mb-3">
        {floor.name} <span class="text-neutral-400 font-normal">· {ft.length} tables</span>
      </h2>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {#each ft as table (table._id)}
          {@const code = codeByTable.get(table._id)}
          {@const open = openByTable.get(table._id)}
          {@const st = statsByTable.get(table._id)}
          {@const hasQr = !!code}
          <div class="border rounded-xl p-3 flex flex-col items-center gap-2 text-center transition-colors {hasQr ? 'border-neutral-200 bg-white' : 'border-dashed border-amber-300 bg-amber-50/40'}">
            <!-- Slot identity + live state -->
            <div class="w-full flex items-center justify-between">
              <span class="text-lg font-bold text-neutral-900">{table.label}</span>
              {#if open}
                <span class="session-dot" title="Guests ordering now"></span>
              {:else if hasQr}
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-500" title="Active"></span>
              {:else}
                <span class="w-2.5 h-2.5 rounded-full border-2 border-amber-400" title="No code"></span>
              {/if}
            </div>
            <span class="text-xs text-neutral-500">Cap. {table.capacity}</span>

            <!-- QR graphic -->
            <div class="qr-box">
              {#if code && qrSvgs[code.token]}
                {@html qrSvgs[code.token]}
              {:else}
                <div class="qr-empty">No QR</div>
              {/if}
            </div>

            <!-- Per-table order stats (today) -->
            {#if st}
              <div class="w-full text-xs rounded-lg bg-neutral-50 px-2 py-1.5 flex justify-between">
                <span class="text-neutral-500">{st.orderCount} order{st.orderCount > 1 ? 's' : ''}</span>
                <span class="font-semibold text-neutral-800">{fmt(st.totalCents)}</span>
              </div>
            {:else}
              <div class="w-full text-xs rounded-lg bg-neutral-50 px-2 py-1.5 text-neutral-400">No orders today</div>
            {/if}

            <!-- Code meta + provisioning -->
            {#if code}
              <span class="text-xs text-neutral-400">v{code.version} · {code.scansCount} scans</span>
              <div class="flex gap-1.5 w-full">
                <button class="btn-sm flex-1" disabled={busy} on:click={() => rotateOne(table._id)}>Rotate</button>
                <button class="btn-sm btn-danger" disabled={busy} on:click={() => offOne(code._id)}>Off</button>
              </div>
            {:else}
              <button class="btn-sm btn-primary w-full" disabled={busy} on:click={() => genOne(table._id)}>Generate</button>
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
  .btn-sm { padding: 0.35rem 0.6rem; font-size: 0.75rem; border: 1px solid #e5e5e5; border-radius: 0.375rem; background: #fff; cursor: pointer; flex: 1; }
  .btn-sm:hover { background: #f5f5f5; }
  .btn-primary { background: #1a1a1a; color: #fff; border-color: #1a1a1a; }
  .btn-primary:hover { background: #333; }
  .btn-danger { color: #dc2626; border-color: #fca5a5; }
  .qr-box { display: grid; place-items: center; min-height: 120px; width: 100%; }
  .qr-box :global(svg) { width: 100%; max-width: 120px; height: auto; }
  .qr-empty { height: 120px; display: grid; place-items: center; border: 1px dashed #e5e5e5; border-radius: 0.5rem; width: 100%; font-size: 0.75rem; color: #999; }
  .session-dot { display: inline-block; width: 9px; height: 9px; border-radius: 999px; background: #16a34a; box-shadow: 0 0 0 3px color-mix(in srgb, #16a34a 25%, transparent); animation: pulse-dot 2s ease-in-out infinite; }
  @keyframes pulse-dot { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
  .dev-hint { margin: 0.25rem 0 0; padding: 0.35rem 0.6rem; border-radius: 0.375rem; background: rgba(22,163,74,0.1); color: #16a34a; font-size: 0.875rem; font-weight: 500; }
  .dev-hint.warn { background: rgba(245,158,11,0.1); color: #b45309; }
  @media print { .btn, .btn-ghost, .btn-sm { display: none !important; } }
</style>
