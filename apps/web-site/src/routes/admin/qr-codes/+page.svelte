<script lang="ts">
  import { browser } from '$app/environment';
  import { useQuery, useConvexClient } from 'convex-svelte';
  import QRCode from 'qrcode';
  import { env as publicEnv } from '$env/dynamic/public';
  import { api } from '$convex/_generated/api';
  import type { Id } from '$convex/_generated/dataModel';

  const client = useConvexClient();

  // ── Admin session token ─────────────────────────────────────────────────
  // Reads the non-httpOnly session cookie that login/+page.server.ts sets.
  // Server re-validates via requireRole on every auth-gated call.
  function token(): string {
    if (!browser) return '';
    const match = document.cookie.match(/fulala_admin_session=([^;]+)/);
    if (!match) return '';
    try { return JSON.parse(decodeURIComponent(match[1]))?.token ?? ''; } catch { return ''; }
  }

  // ── Data ────────────────────────────────────────────────────────────────
  const floorsQ = browser ? useQuery(api.tables.listFloors) : null;
  const tablesQ = browser ? useQuery(api.tables.listTables) : null;
  const codesQ = browser ? useQuery(api.qrCodes.listAll) : null;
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

  // ── LAN-IP detection for dev QR URLs ────────────────────────────────────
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

  const orderingPort = 5173;
  const explicitBase = publicEnv.PUBLIC_QR_BASE_URL || '';
  const isLocalhost = browser && (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
  const devOrigin = injectedLanIp || (browser ? lanIp : '');
  let qrBase = $derived(
    explicitBase ||
    (isLocalhost ? `http://${devOrigin || 'localhost'}:${orderingPort}` : (browser ? location.origin : '')),
  );
  $effect(() => { if (browser && isLocalhost && !injectedLanIp && !lanIp) detectLanIp().then((ip) => { lanIp = ip; }); });

  // ── QR SVG cache ────────────────────────────────────────────────────────
  let qrSvgs: Record<string, string> = $state({});
  $effect(() => { qrBase; qrSvgs = {}; });
  async function genQr(token: string) {
    const url = `${qrBase}/t/${token}`;
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, width: 240 });
    qrSvgs = { ...qrSvgs, [token]: svg };
  }
  $effect(() => {
    if (browser && qrBase) for (const c of codes) {
      if (c.token && !qrSvgs[c.token]) genQr(c.token);
    }
  });

  // ── Actions ──────────────────────────────────────────────────────────────
  let busy = $state(false);
  let error = $state('');
  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    error = '';
    try { await fn(); } catch (e: unknown) {
      error = e instanceof Error ? e.message : 'Action failed';
    } finally { busy = false; }
  }
  const genOne = (tableId: Id<'tables'>) => act(() => client.mutation(api.qrCodes.generateForTable, { tableId, token: token() }));
  const rotateOne = (tableId: Id<'tables'>) => act(() => client.mutation(api.qrCodes.rotate, { tableId, token: token() }));
  const offOne = (qrCodeId: Id<'qrCodes'>) => act(() => client.mutation(api.qrCodes.deactivate, { qrCodeId, token: token() }));
  const onOne = (qrCodeId: Id<'qrCodes'>) => act(() => client.mutation(api.qrCodes.reactivate, { qrCodeId, token: token() }));

  // ── Lightbox ──────────────────────────────────────────────────────────────
  let lightboxCode = $state<{ token: string; label: string } | null>(null);
  $effect(() => {
    if (lightboxCode && browser) {
      const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') lightboxCode = null; };
      window.addEventListener('keydown', handler);
      document.body.style.overflow = 'hidden';
      return () => { window.removeEventListener('keydown', handler); document.body.style.overflow = ''; };
    }
  });

  function tablesOnFloor(floorId: string) {
    return tables.filter((t) => t.floorId === floorId);
  }

  // ── Status helpers ───────────────────────────────────────────────────────
  type QrStatus = 'live' | 'active' | 'inactive' | 'empty';

  function statusFor(tableId: string): QrStatus {
    if (openByTable.get(tableId)) return 'live';
    const code = codeByTable.get(tableId);
    if (!code) return 'empty';
    return code.isActive ? 'active' : 'inactive';
  }

  const totalTables = tables.length;
  const totalActive = codes.filter((c) => c.isActive).length;
  const totalInactive = codes.filter((c) => !c.isActive).length;
  const neverHad = totalTables - codes.length;

  function fmt(n: number) { return (n / 100).toFixed(2) + ' Kč'; }
</script>

<svelte:head><title>QR Codes — FULALA Admin</title></svelte:head>

<div class="qr-page">
  <!-- ── Header ──────────────────────────────────────────────────────────── -->
  <header class="header">
    <div class="header-text">
      <h1>QR Codes</h1>
      <p class="summary">
        {totalTables} spots
        <span class="dot">·</span>
        <span class="text-strong">{totalActive} active</span>
        {#if totalInactive > 0}<span class="dot">·</span><span class="text-faded">{totalInactive} off</span>{/if}
        {#if neverHad > 0}<span class="dot">·</span><span class="text-faded">{neverHad} unprovisioned</span>{/if}
      </p>
      <p class="base-url">
        Pointing to <code>{qrBase}/t/…</code>
        {#if isLocalhost && devOrigin}
          <span class="lan-note">Scannable at <strong>http://{devOrigin}:{orderingPort}</strong></span>
        {:else if isLocalhost}
          <span class="lan-warn">No LAN IP — connect to WiFi for phone scanning</span>
        {/if}
      </p>
    </div>
    <button class="btn-print" onclick={() => window.print()}>Print sheet</button>
  </header>

  <!-- ── Legend ────────────────────────────────────────────────────────────── -->
  <div class="legend">
    <span class="legend-item"><span class="legend-dot live"></span>Live session</span>
    <span class="legend-item"><span class="legend-dot active"></span>Active</span>
    <span class="legend-item"><span class="legend-dot inactive"></span>Turned off</span>
    <span class="legend-item"><span class="legend-dot empty"></span>Unprovisioned</span>
  </div>

  <!-- ── Error banner ────────────────────────────────────────────────────── -->
  {#if error}
    <div class="error-banner">
      <span>{error}</span>
      <button class="error-dismiss" onclick={() => error = ''}>✕</button>
    </div>
  {/if}

  <!-- ── Floor grids ─────────────────────────────────────────────────────── -->
  {#each floors as floor (floor._id)}
    {@const ft = tablesOnFloor(floor._id)}
    <section class="floor">
      <h2 class="floor-name">{floor.name} <span class="floor-count">{ft.length}</span></h2>
      <div class="grid">
        {#each ft as table (table._id)}
          {@const code = codeByTable.get(table._id)}
          {@const status = statusFor(table._id)}
          {@const open = openByTable.get(table._id)}
          {@const st = statsByTable.get(table._id)}
          <div class="card status-{status}">
            <!-- Status strip — the single color accent -->
            <div class="status-strip"></div>

            <!-- QR visual -->
            <button class="qr-hero"
                    onclick={() => code ? lightboxCode = { token: code.token, label: table.label } : undefined}
                    disabled={!code}
                    title={code ? 'Click to enlarge' : 'No code generated'}>
              {#if code && qrSvgs[code.token]}
                <div class="qr-svg" class:dimmed={status === 'inactive'}>{@html qrSvgs[code.token]}</div>
              {:else if code}
                <div class="qr-loading"></div>
              {:else}
                <div class="qr-empty">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2">
                    <rect x="3" y="3" width="7" height="7" rx="1"/>
                    <rect x="14" y="3" width="7" height="7" rx="1"/>
                    <rect x="3" y="14" width="7" height="7" rx="1"/>
                    <circle cx="17.5" cy="17.5" r="1.5"/>
                    <path d="M14 14h3m0 0h3m-3 0v3m0-3v-3"/>
                  </svg>
                </div>
              {/if}
            </button>

            <!-- Identity -->
            <div class="card-meta">
              <div class="card-identity">
                <span class="table-label">{table.label}</span>
                <span class="table-capacity">{table.capacity} seats</span>
              </div>
              <span class="status-label {status}">
                {#if open}Live{:else if status === 'active'}Active{:else if status === 'inactive'}Off{:else}No code{/if}
              </span>
            </div>

            <!-- Stats -->
            <div class="card-stats">
              {#if st}
                <span>{st.orderCount} order{st.orderCount > 1 ? 's' : ''}</span>
                <span class="stat-total">{fmt(st.totalCents)}</span>
              {:else}
                <span class="stat-muted">No orders today</span>
              {/if}
            </div>

            <!-- Actions -->
            {#if code}
              <div class="card-footer">
                <span class="code-version">v{code.version} · {code.scansCount} scans</span>
                {#if code.isActive}
                  <div class="actions">
                    <button class="action-btn rotate" disabled={busy} onclick={() => rotateOne(table._id)} title="Invalidate and issue a new code">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 4v6h6M23 20v-6h-6"/><path d="M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15"/></svg>
                      Rotate
                    </button>
                    <button class="action-btn deactivate" disabled={busy} onclick={() => offOne(code._id)} title="Disable — stops new scans">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M4.93 4.93l14.14 14.14"/></svg>
                      Off
                    </button>
                  </div>
                {:else}
                  <button class="action-btn reactivate" disabled={busy} onclick={() => onOne(code._id)} title="Re-enable this code">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>
                    Turn on
                  </button>
                {/if}
              </div>
            {:else}
              <div class="card-footer">
                <button class="action-btn generate" disabled={busy} onclick={() => genOne(table._id)}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14m-7-7h14"/></svg>
                  Generate code
                </button>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </section>
  {/each}
</div>

<!-- ── Lightbox ──────────────────────────────────────────────────────────── -->
{#if lightboxCode}
  <div class="lightbox" onclick={() => lightboxCode = null} role="dialog" aria-modal="true" aria-label="QR code for {lightboxCode.label}">
    <div class="lightbox-inner" onclick={(e) => e.stopPropagation()}>
      <button class="lightbox-close" onclick={() => lightboxCode = null}>✕</button>
      <div class="lightbox-qr">
        {#if qrSvgs[lightboxCode.token]}
          {@html qrSvgs[lightboxCode.token]}
        {:else}
          <div class="qr-loading"></div>
        {/if}
      </div>
      <p class="lightbox-label">{lightboxCode.label}</p>
    </div>
  </div>
{/if}

<style>
  /* ═══════════════════════════════════════════════════════════════════════
     QR Codes — Scandinavian restraint × Fulala warmth.

     Foundation: monochrome ink-on-canvas. Black, white, alpha-black rungs.
     Accent: fulala-red used sparingly — only for "live" (guests ordering NOW).
     Typography: Outfit (body) — one family, weight for hierarchy.
     Spacing: 8px rhythm. Space is the separator, not borders.
     ═══════════════════════════════════════════════════════════════════════ */

  .qr-page {
    max-width: 1200px;
    margin: 0 auto;
  }

  /* ── Header ──────────────────────────────────────────────────────────── */
  .header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 2rem;
    margin-bottom: 1.5rem;
    flex-wrap: wrap;
  }

  h1 {
    font-family: var(--font-body);
    font-size: 1.5rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.1;
    margin: 0;
    color: #000;
  }

  .summary {
    margin: 0.375rem 0 0;
    font-size: 0.875rem;
    color: rgb(0 0 0 / 44%);
  }

  .summary .dot {
    margin: 0 0.4em;
    color: rgb(0 0 0 / 18%);
  }

  .summary .text-strong {
    color: rgb(0 0 0 / 72%);
    font-weight: 500;
  }

  .summary .text-faded {
    color: rgb(0 0 0 / 38%);
  }

  .base-url {
    margin: 0.375rem 0 0;
    font-size: 0.8125rem;
    color: rgb(0 0 0 / 38%);
  }

  .base-url code {
    font-family: ui-monospace, 'SF Mono', 'Cascadia Code', monospace;
    font-size: 0.75rem;
    background: rgb(0 0 0 / 4%);
    padding: 0.15em 0.4em;
    border-radius: 4px;
    color: rgb(0 0 0 / 64%);
  }

  .lan-note {
    display: block;
    margin-top: 0.25rem;
    font-size: 0.8125rem;
    color: rgb(0 0 0 / 44%);
  }

  .lan-note strong {
    font-weight: 500;
    color: rgb(0 0 0 / 72%);
  }

  .lan-warn {
    display: block;
    margin-top: 0.25rem;
    font-size: 0.8125rem;
    color: rgb(0 0 0 / 44%);
  }

  .btn-print {
    font-family: var(--font-body);
    font-size: 0.8125rem;
    font-weight: 500;
    padding: 0.5rem 1rem;
    border: 1px solid rgb(0 0 0 / 10%);
    border-radius: 6px;
    background: #fff;
    color: rgb(0 0 0 / 64%);
    cursor: pointer;
    transition: border-color 160ms ease, color 160ms ease;
    white-space: nowrap;
  }

  .btn-print:hover {
    border-color: rgb(0 0 0 / 25%);
    color: #000;
  }

  /* ── Legend ───────────────────────────────────────────────────────────── */
  .legend {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    margin-bottom: 2rem;
    padding: 0.625rem 0;
    border-bottom: 1px solid rgb(0 0 0 / 6%);
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.75rem;
    color: rgb(0 0 0 / 44%);
    font-weight: 500;
  }

  .legend-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .legend-dot.live {
    background: var(--color-fulala-red);
    box-shadow: 0 0 0 3px rgb(232 54 54 / 12%);
  }

  .legend-dot.active {
    background: #000;
  }

  .legend-dot.inactive {
    background: rgb(0 0 0 / 25%);
  }

  .legend-dot.empty {
    width: 5px;
    height: 5px;
    border: 1.5px solid rgb(0 0 0 / 20%);
    background: transparent;
  }

  /* ── Error banner ────────────────────────────────────────────────────── */
  .error-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 2rem;
    padding: 0.75rem 1rem;
    background: rgb(232 54 54 / 6%);
    border-radius: 6px;
    font-size: 0.8125rem;
    color: var(--color-fulala-red);
  }

  .error-dismiss {
    background: none;
    border: none;
    font-size: 0.875rem;
    color: rgb(0 0 0 / 35%);
    cursor: pointer;
    padding: 0.25rem;
  }

  .error-dismiss:hover {
    color: rgb(0 0 0 / 72%);
  }

  /* ── Floor section ───────────────────────────────────────────────────── */
  .floor {
    margin-bottom: 3rem;
  }

  .floor-name {
    font-family: var(--font-body);
    font-size: 1rem;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: #000;
    margin: 0 0 1rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid rgb(0 0 0 / 8%);
  }

  .floor-count {
    font-weight: 400;
    color: rgb(0 0 0 / 28%);
    font-size: 0.875rem;
  }

  /* ── Grid ────────────────────────────────────────────────────────────── */
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 1.25rem;
  }

  /* ── Card ────────────────────────────────────────────────────────────── */
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 1rem;
    border: 1px solid rgb(0 0 0 / 8%);
    border-radius: 8px;
    background: #fff;
    transition: border-color 200ms ease;
    overflow: hidden;
  }

  .card:hover {
    border-color: rgb(0 0 0 / 18%);
  }

  /* Status strip — the single 3px accent at the top */
  .status-strip {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: transparent;
  }

  .card.status-live {
    border-color: rgb(232 54 54 / 20%);
  }

  .card.status-live .status-strip {
    background: var(--color-fulala-red);
  }

  .card.status-live:hover {
    border-color: rgb(232 54 54 / 35%);
  }

  .card.status-inactive {
    background: rgb(0 0 0 / 2%);
  }

  .card.status-empty {
    border-style: dashed;
    border-color: rgb(0 0 0 / 12%);
  }

  /* Status label */
  .status-label {
    font-size: 0.6875rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 0.2rem 0.5rem;
    border-radius: 4px;
    white-space: nowrap;
  }

  .status-label.live {
    background: rgb(232 54 54 / 10%);
    color: var(--color-fulala-red);
  }

  .status-label.active {
    background: rgb(0 0 0 / 6%);
    color: rgb(0 0 0 / 64%);
  }

  .status-label.inactive {
    background: rgb(0 0 0 / 4%);
    color: rgb(0 0 0 / 38%);
  }

  .status-label.empty {
    background: none;
    color: rgb(0 0 0 / 28%);
    border: 1px dashed rgb(0 0 0 / 15%);
  }

  /* ── QR hero ─────────────────────────────────────────────────────────── */
  .qr-hero {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    aspect-ratio: 1;
    padding: 1rem;
    background: none;
    border: none;
    cursor: pointer;
    border-radius: 6px;
    transition: background 160ms ease;
  }

  .qr-hero:hover:not(:disabled) {
    background: rgb(0 0 0 / 3%);
  }

  .qr-hero:disabled {
    cursor: default;
  }

  .qr-svg {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .qr-svg :global(svg) {
    width: 100%;
    height: 100%;
  }

  .qr-svg.dimmed {
    opacity: 0.18;
    filter: grayscale(1);
  }

  .qr-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 50%;
    height: 50%;
    color: rgb(0 0 0 / 12%);
  }

  .qr-empty svg {
    width: 100%;
    height: 100%;
  }

  .qr-loading {
    width: 50%;
    height: 50%;
    border-radius: 6px;
    background: linear-gradient(90deg, rgb(0 0 0 / 3%) 25%, rgb(0 0 0 / 6%) 50%, rgb(0 0 0 / 3%) 75%);
    background-size: 200% 100%;
    animation: shimmer 1.5s infinite;
  }

  @keyframes shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }

  /* ── Meta row ────────────────────────────────────────────────────────── */
  .card-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .card-identity {
    display: flex;
    flex-direction: column;
    gap: 0.0625rem;
  }

  .table-label {
    font-size: 0.9375rem;
    font-weight: 600;
    color: #000;
    letter-spacing: -0.01em;
  }

  .table-capacity {
    font-size: 0.75rem;
    color: rgb(0 0 0 / 35%);
  }

  /* ── Stats row ───────────────────────────────────────────────────────── */
  .card-stats {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.75rem;
    color: rgb(0 0 0 / 44%);
    padding: 0.375rem 0;
    border-top: 1px solid rgb(0 0 0 / 5%);
  }

  .stat-total {
    font-weight: 600;
    color: rgb(0 0 0 / 72%);
  }

  .stat-muted {
    color: rgb(0 0 0 / 25%);
  }

  /* ── Footer actions ──────────────────────────────────────────────────── */
  .card-footer {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
  }

  .code-version {
    font-size: 0.6875rem;
    color: rgb(0 0 0 / 28%);
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: flex;
    gap: 0.375rem;
  }

  .action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-family: var(--font-body);
    font-size: 0.75rem;
    font-weight: 500;
    padding: 0.4rem 0.65rem;
    border: 1px solid rgb(0 0 0 / 10%);
    border-radius: 5px;
    background: #fff;
    color: rgb(0 0 0 / 64%);
    cursor: pointer;
    transition: all 160ms ease;
    flex: 1;
    justify-content: center;
  }

  .action-btn:hover:not(:disabled) {
    border-color: rgb(0 0 0 / 25%);
    color: #000;
  }

  .action-btn:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .action-btn svg {
    width: 12px;
    height: 12px;
    flex-shrink: 0;
  }

  .action-btn.rotate:hover:not(:disabled) {
    border-color: rgb(0 0 0 / 30%);
  }

  .action-btn.deactivate {
    color: rgb(0 0 0 / 44%);
  }

  .action-btn.deactivate:hover:not(:disabled) {
    color: #000;
    border-color: rgb(0 0 0 / 30%);
  }

  .action-btn.reactivate {
    flex: 1;
    color: #000;
    border-color: rgb(0 0 0 / 18%);
  }

  .action-btn.reactivate:hover:not(:disabled) {
    border-color: rgb(0 0 0 / 35%);
  }

  .action-btn.generate {
    flex: 1;
    color: #fff;
    font-weight: 600;
    border-color: var(--color-fulala-red);
    background: var(--color-fulala-red);
  }

  .action-btn.generate:hover:not(:disabled) {
    border-color: #c92d2d;
    background: #c92d2d;
  }

  /* ── Lightbox ────────────────────────────────────────────────────────── */
  .lightbox {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgb(255 255 255 / 92%);
    backdrop-filter: blur(4px);
    animation: fade-in 180ms ease;
  }

  @keyframes fade-in {
    from { opacity: 0; }
    to { opacity: 1; }
  }

  .lightbox-inner {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.25rem;
    padding: 3rem;
    max-width: 480px;
    width: 90vw;
  }

  .lightbox-close {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    width: 36px;
    height: 36px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: none;
    border: none;
    font-size: 1.125rem;
    color: rgb(0 0 0 / 44%);
    cursor: pointer;
    border-radius: 50%;
    transition: all 160ms ease;
  }

  .lightbox-close:hover {
    background: rgb(0 0 0 / 5%);
    color: #000;
  }

  .lightbox-qr {
    width: 100%;
    max-width: 360px;
    aspect-ratio: 1;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .lightbox-qr :global(svg) {
    width: 100%;
    height: 100%;
  }

  .lightbox-qr .qr-loading {
    width: 50%;
    height: 50%;
  }

  .lightbox-label {
    font-size: 1.25rem;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: #000;
    margin: 0;
  }

  /* ── Print ───────────────────────────────────────────────────────────── */
  @media print {
    .header-actions,
    .btn-print,
    .action-btn,
    .actions,
    .error-banner,
    .legend {
      display: none !important;
    }

    .card {
      break-inside: avoid;
      border: 1px solid #ddd !important;
    }

    .status-strip {
      display: none;
    }

    .qr-svg.dimmed {
      opacity: 1;
      filter: none;
    }

    .qr-hero {
      cursor: default;
    }

    .qr-hero:hover {
      background: none;
    }

    .floor {
      break-inside: avoid;
    }
  }

  /* ── Responsive ──────────────────────────────────────────────────────── */
  @media (max-width: 640px) {
    .grid {
      grid-template-columns: repeat(2, 1fr);
      gap: 0.75rem;
    }

    h1 {
      font-size: 1.375rem;
    }

    .qr-hero {
      padding: 0.75rem;
    }

    .legend {
      flex-wrap: wrap;
      gap: 0.75rem;
    }
  }
</style>
