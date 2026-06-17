<script lang="ts">
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { onMount } from 'svelte';
  import { api } from '$canonical/_generated/api';
  import { AdminHeader } from '$lib/components/admin';
  import StaffLangToggle from '$lib/components/admin/StaffLangToggle.svelte';
  import { st } from '$lib/i18n/staff.svelte';
  import { Button } from '$lib/components/ui';

  const client = useConvexClient();

  // ── Floors (two-floor management) ─────────────────────────────────────────────
  //    `floorsQuery` drives the tab bar; `floorPlanQuery` loads the *selected*
  //    floor's tables. Selecting falls back to the active floor until a tab is
  //    chosen, so the canvas renders immediately on load.
  let selectedFloorId = $state<string | null>(null);
  const floorsQuery = useQuery(api.floorPlans.list, () => ({}));
  const floorPlanQuery = useQuery(api.floorPlans.getFloorWithOrders, () => ({
    ...(selectedFloorId ? { floorId: selectedFloorId as any } : {}),
  }));

  // Adopt the loaded floor's id as the selection (keeps tab highlight in sync).
  $effect(() => {
    if (!selectedFloorId && floorPlanQuery.data?._id) {
      selectedFloorId = floorPlanQuery.data._id;
    }
  });

  // ── Lock (prevent accidental drags / edits) — persisted locally ───────────────
  let locked = $state(false);
  onMount(() => {
    locked = localStorage.getItem('floorplan-locked') === '1';
  });
  function toggleLock() {
    locked = !locked;
    localStorage.setItem('floorplan-locked', locked ? '1' : '0');
    if (locked) { editTableId = null; pickerTableId = null; }
  }

  // ── Canvas refs ──────────────────────────────────────────────────────────────
  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D;
  let dpr = 1;

  // ── Local mutable table state (not $state — mutating directly avoids Svelte
  //    reactivity overhead inside the 60fps draw loop) ─────────────────────────
  let localTables: any[] = [];

  // ── Drag state ───────────────────────────────────────────────────────────────
  let draggingId: string | null = null;
  let dragOffset = { x: 0, y: 0 };
  let dragMoved = false;

  // ── Party mode + color picker ────────────────────────────────────────────────
  let partyMode = $state(false);
  let pickerTableId = $state<string | null>(null);
  let pickerPos = $state({ x: 0, y: 0 });

  // ── Edit popover (click a node → edit title + person count) ───────────────────
  //    Mirrors the color-picker overlay: positioned in container coords via editPos.
  //    Edits live in `editDraft` (separate from localTables) so a Convex tick can
  //    repaint other tables without clobbering the field you're typing in.
  let editTableId = $state<string | null>(null);
  let editPos = $state({ x: 0, y: 0 });
  let editDraft = $state({ name: '', capacity: 1, status: 'available', shape: 'square' });

  const SHAPES = ['round', 'square', 'rectangle'] as const;
  const STATUSES = ['available', 'occupied', 'reserved', 'cleaning'] as const;

  const PARTY_COLORS = [
    { label: 'Rose',     value: '#fda4af' },
    { label: 'Peach',    value: '#fdba74' },
    { label: 'Lemon',    value: '#fde047' },
    { label: 'Lime',     value: '#86efac' },
    { label: 'Mint',     value: '#6ee7b7' },
    { label: 'Sky',      value: '#7dd3fc' },
    { label: 'Lavender', value: '#c4b5fd' },
    { label: 'Pink',     value: '#f9a8d4' },
    { label: 'Teal',     value: '#5eead4' },
    { label: 'Coral',    value: '#fca5a5' },
    { label: 'Indigo',   value: '#a5b4fc' },
    { label: 'Purple',   value: '#d8b4fe' },
  ];

  const STATUS_COLORS: Record<string, { fill: string; stroke: string }> = {
    available: { fill: '#dcfce7', stroke: '#16a34a' },
    occupied:  { fill: '#fee2e2', stroke: '#dc2626' },
    reserved:  { fill: '#fef9c3', stroke: '#ca8a04' },
    cleaning:  { fill: '#dbeafe', stroke: '#2563eb' },
  };

  // ── Seating summary (reactive, from localTables synced on Convex tick) ───────
  let counts = $state({ available: 0, occupied: 0, reserved: 0, cleaning: 0, totalTables: 0, seatedGuests: 0, totalSeats: 0, occupancyPct: 0 });

  function recomputeCounts() {
    const by = { available: 0, occupied: 0, reserved: 0, cleaning: 0 };
    let seatedGuests = 0;
    let totalSeats = 0;
    for (const t of localTables) {
      by[t.status as keyof typeof by] = (by[t.status as keyof typeof by] ?? 0) + 1;
      totalSeats += t.capacity;
      if (t.status === 'occupied') seatedGuests += t.capacity;
    }
    counts = {
      ...by,
      totalTables: localTables.length,
      totalSeats,
      seatedGuests,
      occupancyPct: localTables.length ? Math.round((by.occupied / localTables.length) * 100) : 0,
    };
  }

  // ── Sync from Convex (only while not dragging) ───────────────────────────────
  $effect(() => {
    const data = floorPlanQuery.data;
    if (data?.tables && !draggingId) {
      localTables = data.tables.map((t: any) => ({ ...t, position: { ...t.position } }));
      recomputeCounts();
      draw();
    }
  });

  // ── Canvas draw ──────────────────────────────────────────────────────────────
  function draw() {
    if (!ctx || !canvas) return;
    const W = canvas.width / dpr;
    const H = canvas.height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    // Background
    ctx.fillStyle = '#f9fafb';
    ctx.fillRect(0, 0, W, H);

    // Dot grid
    ctx.fillStyle = '#d1d5db';
    for (let x = 20; x < W; x += 20) {
      for (let y = 20; y < H; y += 20) {
        ctx.beginPath();
        ctx.arc(x, y, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const table of localTables) {
      drawTable(table);
    }

    ctx.restore();
  }

  function drawTable(table: any) {
    const { x, y, width, height, rotation } = table.position;
    const colors = STATUS_COLORS[table.status] ?? STATUS_COLORS.available;
    const fillColor = table.accentColor ?? colors.fill;
    const isSelected = pickerTableId === table._id || editTableId === table._id;

    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    if (rotation) ctx.rotate((rotation * Math.PI) / 180);

    // Shadow for selected
    if (isSelected) {
      ctx.shadowColor = '#6366f1';
      ctx.shadowBlur = 12;
    }

    // Table body
    ctx.beginPath();
    if (table.shape === 'round') {
      ctx.ellipse(0, 0, width / 2, height / 2, 0, 0, Math.PI * 2);
    } else {
      const r = Math.min(10, width * 0.12);
      roundRect(ctx, -width / 2, -height / 2, width, height, r);
    }
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = isSelected ? '#6366f1' : (table.accentColor ? '#00000026' : colors.stroke);
    ctx.lineWidth = isSelected ? 2.5 : 2;
    ctx.stroke();

    // Status dot (only when accent color overrides the status fill)
    if (table.accentColor) {
      ctx.beginPath();
      ctx.arc(width / 2 - 9, -height / 2 + 9, 5, 0, Math.PI * 2);
      ctx.fillStyle = colors.stroke;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Table name
    ctx.shadowBlur = 0;
    ctx.fillStyle = table.accentColor ? '#111827cc' : '#1f2937';
    ctx.font = `bold ${Math.max(9, Math.min(12, width * 0.14))}px ui-sans-serif, system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(table.name, 0, table.currentOrder ? -9 : -5);

    // Capacity
    ctx.fillStyle = '#6b7280';
    ctx.font = `${Math.max(8, Math.min(10, width * 0.12))}px ui-sans-serif, system-ui`;
    ctx.fillText(`${table.capacity}p`, 0, table.currentOrder ? 5 : 8);

    // Order badge
    if (table.currentOrder) {
      const badge = `#${table.currentOrder.orderNumber?.split('-')[1] ?? '?'}`;
      const bw = ctx.measureText(badge).width + 10;
      ctx.fillStyle = '#dc2626';
      roundRect(ctx, -bw / 2, 14, bw, 14, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px ui-sans-serif, system-ui';
      ctx.fillText(badge, 0, 21);
    }

    ctx.restore();
  }

  function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    if (typeof c.roundRect === 'function') {
      c.roundRect(x, y, w, h, r);
    } else {
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    }
  }

  // ── Hit testing ──────────────────────────────────────────────────────────────
  function hitTest(cx: number, cy: number): any | null {
    for (let i = localTables.length - 1; i >= 0; i--) {
      const t = localTables[i];
      const { x, y, width, height } = t.position;
      if (cx >= x && cx <= x + width && cy >= y && cy <= y + height) return t;
    }
    return null;
  }

  function canvasXY(e: MouseEvent) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // ── Mouse handlers ───────────────────────────────────────────────────────────
  function onMouseDown(e: MouseEvent) {
    pickerTableId = null;
    editTableId = null;
    removeError = null;
    if (locked) return; // layout locked: no drag, no select
    const { x, y } = canvasXY(e);
    const table = hitTest(x, y);
    if (!table) return;
    draggingId = table._id;
    dragOffset = { x: x - table.position.x, y: y - table.position.y };
    dragMoved = false;
  }

  function onMouseMove(e: MouseEvent) {
    if (!draggingId) return;
    const { x, y } = canvasXY(e);
    const table = localTables.find(t => t._id === draggingId);
    if (!table) return;
    const nx = Math.max(0, x - dragOffset.x);
    const ny = Math.max(0, y - dragOffset.y);
    if (!dragMoved && (Math.abs(nx - table.position.x) > 3 || Math.abs(ny - table.position.y) > 3)) {
      dragMoved = true;
    }
    table.position.x = nx;
    table.position.y = ny;
    draw();
  }

  async function onMouseUp(e: MouseEvent) {
    if (!draggingId) return;
    const table = localTables.find(t => t._id === draggingId);

    if (table && !dragMoved) {
      if (partyMode) {
        // Show color picker overlay
        const canvasRect = canvas.getBoundingClientRect();
        const tableScreenX = canvasRect.left + table.position.x;
        const tableScreenY = canvasRect.top + table.position.y + table.position.height + 6;
        pickerTableId = table._id;
        // Position relative to the canvas container
        pickerPos = {
          x: table.position.x,
          y: table.position.y + table.position.height + 6,
        };
        draw();
      } else {
        // Open edit popover anchored below the table
        editTableId = table._id;
        editPos = {
          x: table.position.x,
          y: table.position.y + table.position.height + 6,
        };
        editDraft = {
          name: table.name,
          capacity: table.capacity,
          status: table.status,
          shape: table.shape,
        };
        draw();
      }
    } else if (table && dragMoved) {
      await client.mutation(api.tables.updatePosition, { id: table._id, position: table.position });
    }

    draggingId = null;
    dragMoved = false;
  }

  // ── Edit popover actions ─────────────────────────────────────────────────────
  /** Live status change from the popover segmented control. */
  async function setEditStatus(status: (typeof STATUSES)[number]) {
    editDraft.status = status;
    const t = localTables.find((x) => x._id === editTableId);
    if (t) {
      t.status = status;
      recomputeCounts();
      draw();
    }
    if (editTableId) {
      await client.mutation(api.tables.updateStatus, { id: editTableId as any, status });
    }
  }

  function stepCapacity(delta: number) {
    editDraft.capacity = Math.max(1, editDraft.capacity + delta);
  }

  /**
   * Map a shape to canvas dimensions, preserving the node's center. The draw loop
   * only distinguishes round (ellipse) from non-round (rounded rect), so square vs
   * rectangle must differ by w/h — otherwise switching shape looks like a no-op.
   */
  function dimsForShape(shape: string, pos: { x: number; y: number; width: number; height: number; rotation?: number }) {
    const cx = pos.x + pos.width / 2;
    const cy = pos.y + pos.height / 2;
    const w = shape === 'rectangle' ? 112 : 80;
    const h = shape === 'rectangle' ? 68 : 80; // round + square are equal-sided
    return {
      x: Math.max(0, Math.round(cx - w / 2)),
      y: Math.max(0, Math.round(cy - h / 2)),
      width: w,
      height: h,
      ...(pos.rotation !== undefined ? { rotation: pos.rotation } : {}),
    };
  }

  /** Persist title / person count / shape in a single mutation, optimistic-first. */
  async function saveEdit() {
    const id = editTableId;
    if (!id) return;
    const name = editDraft.name.trim();
    const capacity = Math.max(1, Math.round(editDraft.capacity));
    if (!name) return; // title is required

    const t = localTables.find((x) => x._id === id);
    const shapeChanged = t && t.shape !== editDraft.shape;
    const position = t ? dimsForShape(editDraft.shape, t.position) : undefined;
    if (t) {
      t.name = name;
      t.capacity = capacity;
      t.shape = editDraft.shape;
      if (shapeChanged && position) t.position = position;
      recomputeCounts();
      draw();
    }
    editTableId = null;
    await client.mutation(api.tables.update, {
      id: id as any,
      name,
      capacity,
      shape: editDraft.shape as any,
      ...(shapeChanged && position ? { position } : {}),
    });
  }

  // ── Add / remove tables on the canvas ─────────────────────────────────────────
  let removeError = $state<string | null>(null);

  /** Next "Table N" number for the current floor. */
  function nextTableNumber(): number {
    let max = 0;
    for (const t of localTables) {
      const m = /(\d+)/.exec(t.name ?? '');
      if (m) max = Math.max(max, parseInt(m[1], 10));
    }
    return max + 1;
  }

  async function addTable() {
    if (locked) return;
    const floorId = selectedFloorId ?? floorPlanQuery.data?._id;
    if (!floorId) return;
    const W = 80, H = 80;
    const cw = canvas?.parentElement?.clientWidth ?? 800;
    const ch = canvas?.parentElement?.clientHeight ?? 600;
    // Nudge each new table so they don't stack exactly.
    const jitter = (localTables.length % 5) * 18;
    const position = {
      x: Math.max(0, Math.round(cw / 2 - W / 2 + jitter)),
      y: Math.max(0, Math.round(ch / 2 - H / 2 + jitter)),
      width: W,
      height: H,
    };
    await client.mutation(api.tables.create, {
      name: `Table ${nextTableNumber()}`,
      capacity: 4,
      shape: 'square',
      position,
      floorId: floorId as any,
    });
  }

  /** Remove the table currently open in the edit popover (blocked if it has an order). */
  async function deleteTable() {
    const id = editTableId;
    if (!id) return;
    removeError = null;
    try {
      await client.mutation(api.tables.remove, { id: id as any });
      editTableId = null;
    } catch (e: any) {
      removeError = e?.message?.replace(/^.*Error:\s*/, '') ?? 'Could not delete table.';
    }
  }

  // ── Floor management ──────────────────────────────────────────────────────────
  async function addFloor() {
    const n = (floorsQuery.data?.length ?? 0) + 1;
    const id = await client.mutation(api.floorPlans.create, {
      name: `Floor ${n}`,
      width: 1000,
      height: 600,
    });
    selectedFloorId = id as any;
  }

  function selectFloor(id: string) {
    if (id === selectedFloorId) return;
    editTableId = null;
    pickerTableId = null;
    selectedFloorId = id;
  }

  /** Make the viewed floor the live (active) one customers' QR codes resolve to. */
  async function setActiveFloor(id: string) {
    await client.mutation(api.floorPlans.setActive, { id: id as any });
  }

  async function applyColor(color: string | null) {
    if (!pickerTableId) return;
    const id = pickerTableId;
    const table = localTables.find(t => t._id === id);
    if (table) {
      table.accentColor = color;
      draw();
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await client.mutation(api.tables.setAccentColor, { id: id as any, color });
    pickerTableId = null;
  }

  // ── Mount: set up canvas, DPR, resize observer ───────────────────────────────
  onMount(() => {
    ctx = canvas.getContext('2d')!;
    dpr = window.devicePixelRatio || 1;

    function resize() {
      const container = canvas.parentElement!;
      const W = container.clientWidth;
      const H = container.clientHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      draw();
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement!);
    resize();
    return () => ro.disconnect();
  });
</script>

<svelte:head>
  <title>Floor Plan – FULALA Admin</title>
</svelte:head>

<AdminHeader
  title={st('floorPlan')}
  subtitle={st('floorPlanSubtitle')}
  breadcrumbs={[
    { label: 'Admin', href: '/admin' },
    { label: 'Tables', href: '/admin/tables' },
    { label: 'Floor Plan' },
  ]}
>
  {#snippet actions()}
    <!-- Language: EN / 中 / both -->
    <StaffLangToggle />

    <!-- Add table -->
    <button
      onclick={addTable}
      disabled={locked}
      class="flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-700 transition-all hover:bg-neutral-50 disabled:opacity-40"
    >
      <span class="text-base leading-none">＋</span> {st('addTable')}
    </button>

    <!-- Lock toggle -->
    <button
      onclick={toggleLock}
      class="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-all {locked
        ? 'border border-amber-300 bg-amber-50 text-amber-700'
        : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'}"
    >
      <span class="text-base leading-none">{locked ? '🔒' : '🔓'}</span>
      {locked ? st('locked') : st('lock')}
    </button>

    <!-- Party mode toggle -->
    <button
      onclick={() => { partyMode = !partyMode; pickerTableId = null; }}
      class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all {partyMode
        ? 'bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white shadow-md shadow-pink-200'
        : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'}"
    >
      <span class="text-base">{partyMode ? '🎉' : '🎨'}</span>
      {partyMode ? st('partyModeOn') : st('partyMode')}
    </button>
    <a href="/admin/tables">
      <Button variant="secondary">{st('listView')}</Button>
    </a>
  {/snippet}
</AdminHeader>

<!-- Floor tabs — two-floor management -->
<div class="mb-4 flex flex-wrap items-center gap-2">
  {#each floorsQuery.data ?? [] as floor}
    <button
      onclick={() => selectFloor(floor._id)}
      class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-all {selectedFloorId === floor._id
        ? 'border-indigo-300 bg-indigo-50 font-semibold text-indigo-700'
        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'}"
    >
      <span>{floor.name}</span>
      <span class="text-xs text-neutral-400">{floor.tableCount}</span>
      {#if floor.isActive}
        <span class="rounded-full bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-green-700">{st('live')}</span>
      {/if}
    </button>
  {/each}

  <button
    onclick={addFloor}
    class="flex items-center gap-1 rounded-lg border border-dashed border-neutral-300 px-3 py-1.5 text-sm text-neutral-500 hover:bg-neutral-50"
  >
    <span class="text-base leading-none">＋</span> {st('floor')}
  </button>

  {#if selectedFloorId && floorPlanQuery.data && !floorPlanQuery.data.isActive}
    <button
      onclick={() => setActiveFloor(selectedFloorId!)}
      class="ml-auto rounded-lg border border-green-300 bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-100"
      title="Make this the live floor customers' QR codes resolve to"
    >
      {st('setLiveFloor')}
    </button>
  {/if}
</div>

<!-- Live seating bar — Tufte: numbers tell the story, no decoration -->
<div class="mb-5 flex items-center gap-6 rounded-xl border border-neutral-100 bg-white px-5 py-3 text-sm">
  <div class="flex items-center gap-1.5">
    <span class="h-2 w-2 rounded-full bg-neutral-300"></span>
    <span class="font-semibold text-neutral-900">{counts.occupancyPct}%</span>
    <span class="text-neutral-400">{st('capOccupied')}</span>
  </div>
  <div class="h-4 w-px bg-neutral-100"></div>
  <div class="flex items-center gap-1.5">
    <span class="h-2 w-2 rounded-full bg-green-500"></span>
    <span class="font-semibold text-green-700">{counts.available}</span>
    <span class="text-neutral-400">{st('capFree')}</span>
  </div>
  <div class="flex items-center gap-1.5">
    <span class="h-2 w-2 rounded-full bg-red-500"></span>
    <span class="font-semibold text-red-700">{counts.occupied}</span>
    <span class="text-neutral-400">{st('capSeated')}</span>
  </div>
  <div class="flex items-center gap-1.5">
    <span class="h-2 w-2 rounded-full bg-yellow-500"></span>
    <span class="font-semibold text-yellow-700">{counts.reserved}</span>
    <span class="text-neutral-400">{st('capReserved')}</span>
  </div>
  <div class="flex items-center gap-1.5">
    <span class="h-2 w-2 rounded-full bg-blue-500"></span>
    <span class="font-semibold text-blue-700">{counts.cleaning}</span>
    <span class="text-neutral-400">{st('capCleaning')}</span>
  </div>
  <div class="ml-auto text-neutral-400">
    {counts.seatedGuests}/{counts.totalSeats} {st('capGuests')}
  </div>

  {#if locked}
    <div class="ml-2 flex items-center gap-1 text-xs font-medium text-amber-600">🔒 {st('hintLocked')}</div>
  {:else if partyMode}
    <div class="ml-2 text-xs font-medium text-fuchsia-600">
      {st('hintAssignColor')}
    </div>
  {:else}
    <div class="text-xs text-neutral-300">{st('hintEdit')}</div>
  {/if}
</div>

<!-- Canvas container -->
<div class="relative overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50" style="height: 600px;">
  {#if floorPlanQuery.data === undefined}
    <div class="flex h-full items-center justify-center text-neutral-400">Loading…</div>
  {:else if !floorPlanQuery.data || floorPlanQuery.data.tables.length === 0}
    <div class="pointer-events-none flex h-full flex-col items-center justify-center gap-3 text-neutral-500">
      <p>{st('emptyNoTables')}</p>
      <p class="text-sm text-neutral-400">{st('emptyUseAdd')}</p>
    </div>
  {/if}

  <canvas
    bind:this={canvas}
    class="absolute inset-0 {locked ? 'cursor-default' : partyMode ? 'cursor-pointer' : 'cursor-move'}"
    onmousedown={onMouseDown}
    onmousemove={onMouseMove}
    onmouseup={onMouseUp}
    onmouseleave={onMouseUp}
  ></canvas>

  <!-- Color picker overlay -->
  {#if pickerTableId}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="absolute z-10"
      style="left: {pickerPos.x}px; top: {pickerPos.y}px;"
      onclick={(e) => e.stopPropagation()}
    >
      <div class="rounded-xl border border-neutral-200 bg-white p-3 shadow-xl">
        <p class="mb-2 text-xs font-medium text-neutral-500">{st('tableColor')}</p>
        <div class="grid grid-cols-6 gap-1.5">
          {#each PARTY_COLORS as { label, value }}
            <button
              title={label}
              onclick={() => applyColor(value)}
              class="h-7 w-7 rounded-full border-2 border-white shadow-sm ring-offset-1 transition-transform hover:scale-110 hover:ring-2 hover:ring-neutral-300"
              style="background-color: {value};"
            ></button>
          {/each}
        </div>
        <div class="mt-2 flex items-center gap-2">
          <button
            onclick={() => applyColor(null)}
            class="flex-1 rounded-lg border border-neutral-200 px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-50"
          >
            {st('clearColor')}
          </button>
          <button
            onclick={() => (pickerTableId = null)}
            class="rounded-lg border border-neutral-200 px-2 py-1 text-xs text-neutral-400 hover:bg-neutral-50"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  {/if}

  <!-- Edit popover: title + person count (click a table) -->
  {#if editTableId}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="absolute z-10"
      style="left: {editPos.x}px; top: {editPos.y}px;"
      onclick={(e) => e.stopPropagation()}
      onmousedown={(e) => e.stopPropagation()}
    >
      <div class="w-60 rounded-xl border border-neutral-200 bg-white p-3 shadow-xl">
        <!-- Title -->
        <label class="mb-1 block text-xs font-medium text-neutral-500" for="edit-name">{st('title')}</label>
        <input
          id="edit-name"
          bind:value={editDraft.name}
          onkeydown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') editTableId = null; }}
          class="w-full rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm text-neutral-900 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          placeholder="Table name"
        />

        <!-- Person count -->
        <p class="mt-3 mb-1 text-xs font-medium text-neutral-500">{st('personCount')}</p>
        <div class="flex items-center gap-2">
          <button
            onclick={() => stepCapacity(-1)}
            class="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
            aria-label="Decrease person count"
          >−</button>
          <span class="min-w-[2.5rem] text-center text-base font-semibold text-neutral-900">{editDraft.capacity}</span>
          <button
            onclick={() => stepCapacity(1)}
            class="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
            aria-label="Increase person count"
          >+</button>
          <span class="ml-1 text-xs text-neutral-400">{st('seats')}</span>
        </div>

        <!-- Status -->
        <p class="mt-3 mb-1 text-xs font-medium text-neutral-500">{st('statusLabel')}</p>
        <div class="grid grid-cols-2 gap-1.5">
          {#each STATUSES as status}
            <button
              onclick={() => setEditStatus(status)}
              class="rounded-lg border px-2 py-1 text-xs transition-colors {editDraft.status === status
                ? 'border-indigo-300 bg-indigo-50 font-semibold text-indigo-700'
                : 'border-neutral-200 text-neutral-500 hover:bg-neutral-50'}"
            >{st(status)}</button>
          {/each}
        </div>

        <!-- Shape -->
        <p class="mt-3 mb-1 text-xs font-medium text-neutral-500">{st('shapeLabel')}</p>
        <div class="grid grid-cols-3 gap-1.5">
          {#each SHAPES as shape}
            <button
              onclick={() => (editDraft.shape = shape)}
              class="rounded-lg border px-2 py-1 text-xs transition-colors {editDraft.shape === shape
                ? 'border-indigo-300 bg-indigo-50 font-semibold text-indigo-700'
                : 'border-neutral-200 text-neutral-500 hover:bg-neutral-50'}"
            >{st(shape)}</button>
          {/each}
        </div>

        <!-- Actions -->
        <div class="mt-3 flex items-center gap-2">
          <button
            onclick={saveEdit}
            disabled={!editDraft.name.trim()}
            class="flex-1 rounded-lg bg-indigo-600 px-2 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >{st('save')}</button>
          <button
            onclick={() => (editTableId = null)}
            class="rounded-lg border border-neutral-200 px-2 py-1.5 text-xs text-neutral-400 hover:bg-neutral-50"
          >{st('cancel')}</button>
        </div>

        <!-- Remove table -->
        <div class="mt-2 border-t border-neutral-100 pt-2">
          <button
            onclick={deleteTable}
            class="w-full rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
          >{st('removeTable')}</button>
          {#if removeError}
            <p class="mt-1 text-center text-[11px] text-red-500">{removeError}</p>
          {/if}
        </div>
      </div>
    </div>
  {/if}
</div>

<!-- Legend -->
<div class="mt-4 flex flex-wrap items-center gap-5 text-xs text-neutral-400">
  {#each Object.entries({ available: '#16a34a', occupied: '#dc2626', reserved: '#ca8a04', cleaning: '#2563eb' }) as [status, color]}
    <span class="flex items-center gap-1.5">
      <span class="h-2.5 w-2.5 rounded-full" style="background: {color}"></span>
      {st(status)}
    </span>
  {/each}
  {#if partyMode}
    <span class="ml-auto text-fuchsia-500">Party mode: click any table to paint it</span>
  {/if}
</div>
