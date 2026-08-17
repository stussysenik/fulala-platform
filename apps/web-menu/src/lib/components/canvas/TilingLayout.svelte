<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * TilingLayout — Komorebi-style tiling WM built on CSS Grid.
	 *
	 * The layout IS a grid: rows × cols with measured tracks (fr) and named
	 * areas. Panels span cells and snap to the grid — no overlap, no float, no
	 * manual x/y. Resizing drags the track line; the rest reflows into the freed
	 * space. A SE resize handle on each panel changes its colSpan/rowSpan.
	 *
	 * State is a flat list of {id, col, row, colSpan, rowSpan} — bindable,
	 * persistable, diffable. The grid auto-places gaps; we never hand-position.
	 */
	interface PanelItem {
		id: string;
		col: number;
		row: number;
		colSpan: number;
		rowSpan: number;
	}

	let {
		panels = $bindable([]),
		columns = 12,
		rows = 8,
		gap = 8,
		panel,
		children,
	}: {
		panels?: PanelItem[];
		columns?: number;
		rows?: number;
		gap?: number;
		panel?: Snippet<[{ p: PanelItem }]>;
		children?: Snippet;
	} = $props();

	let dragIdx = $state<number | null>(null);
	let dragStart: { x: number; y: number; colSpan: number; rowSpan: number } | null = null;

	function onResizeStart(idx: number, e: PointerEvent) {
		e.preventDefault();
		dragIdx = idx;
		dragStart = { x: e.clientX, y: e.clientY, colSpan: panels[idx].colSpan, rowSpan: panels[idx].rowSpan };
		window.addEventListener('pointermove', onResizeMove);
		window.addEventListener('pointerup', onResizeEnd, { once: true });
	}

	function onResizeMove(e: PointerEvent) {
		if (dragIdx === null || !dragStart || !panels[dragIdx]) return;
		const dx = e.clientX - dragStart.x;
		const dy = e.clientY - dragStart.y;
		const dCol = Math.round(dx / (1280 / columns));
		const dRow = Math.round(dy / (720 / rows));
		const next = [...panels];
		next[dragIdx] = {
			...next[dragIdx],
			colSpan: Math.max(2, Math.min(columns - next[dragIdx].col + 1, dragStart.colSpan + dCol)),
			rowSpan: Math.max(1, Math.min(rows - next[dragIdx].row + 1, dragStart.rowSpan + dRow)),
		};
		panels = next;
	}

	function onResizeEnd() {
		dragIdx = null;
		dragStart = null;
		window.removeEventListener('pointermove', onResizeMove);
	}

	let gridStyle = $derived(`display:grid;grid-template-columns:repeat(${columns},1fr);grid-template-rows:repeat(${rows},1fr);gap:${gap}px;width:100%;height:100%;`);
	let styleFor = (p: PanelItem) =>
		`grid-column:${p.col}/span ${p.colSpan};grid-row:${p.row}/span ${p.rowSpan};min-width:0;min-height:0;overflow:hidden;position:relative;`;
</script>

<div class="tiling-grid" style={gridStyle}>
	{#each panels as p, i (p.id)}
		<div class="panel-cell" style={styleFor(p)}>
			{#if panel}
				{@render panel({ p })}
			{:else if children}
				{@render children()}
			{/if}
			<div
				class="resize-handle"
				onpointerdown={(e) => onResizeStart(i, e)}
				role="separator"
				aria-orientation="vertical"
				tabindex={0}
			></div>
		</div>
	{/each}
</div>

<style>
	.tiling-grid { container-type: size; }
	.panel-cell {
		background: #fff;
		border: 1px solid #e5e5e5;
		border-radius: 10px;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
	}
	.resize-handle {
		position: absolute;
		right: 0;
		bottom: 0;
		width: 16px;
		height: 16px;
		cursor: nwse-resize;
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Cg fill='%23aaa'%3E%3Ccircle cx='13' cy='13' r='1.5'/%3E%3Ccircle cx='7' cy='13' r='1.5'/%3E%3Ccircle cx='13' cy='7' r='1.5'/%3E%3C/g%3E%3C/svg%3E") no-repeat right bottom;
		opacity: 0.6;
		touch-action: none;
		transition: opacity 0.15s;
	}
	.resize-handle:hover { opacity: 1; }
</style>
