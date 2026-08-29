<script lang="ts">
	/**
	 * TilingLayout — Komorebi-style tiling WM built on CSS Grid.
	 * Layout is a grid: rows × cols, panels span cells, no overlap, no float.
	 * Resize handle on each panel drags its track; the rest reflows.
	 * State: flat list of {id, col, row, colSpan, rowSpan} — bindable/persistable.
	 */
	let {
		panels = $bindable(),
		columns = 12,
		rows = 8,
		gap = 8,
	}: {
		panels: { id: string; col: number; row: number; colSpan: number; rowSpan: number }[];
		columns?: number;
		rows?: number;
		gap?: number;
	} = $props();

	let dragIdx: number | null = null;
	let dragStart: { x: number; y: number; colSpan: number; rowSpan: number } | null = null;

	function onResizeStart(idx: number, e: PointerEvent) {
		e.preventDefault();
		dragIdx = idx;
		dragStart = { x: e.clientX, y: e.clientY, colSpan: panels[idx].colSpan, rowSpan: panels[idx].rowSpan };
		window.addEventListener('pointermove', onResizeMove);
		window.addEventListener('pointerup', onResizeEnd, { once: true });
	}
	function onResizeMove(e: PointerEvent) {
		if (dragIdx === null || !dragStart) return;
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
	let styleFor = (p: { col: number; row: number; colSpan: number; rowSpan: number }) =>
		`grid-column:${p.col}/span ${p.colSpan};grid-row:${p.row}/span ${p.rowSpan};min-width:0;min-height:0;overflow:hidden;position:relative;`;
</script>

<div class="tiling-grid" style={gridStyle}>
	{#each panels as p, i (p.id)}
		<div class="panel-cell" style={styleFor(p)}>
			<slot name="panel" {p} />
			<div class="resize-handle" on:pointerdown={(e) => onResizeStart(i, e)} role="separator"></div>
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
		width: 14px;
		height: 14px;
		cursor: nwse-resize;
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14'%3E%3Cg fill='%23ccc'%3E%3Ccircle cx='12' cy='12' r='1.5'/%3E%3Ccircle cx='6' cy='12' r='1.5'/%3E%3Ccircle cx='12' cy='6' r='1.5'/%3E%3C/g%3E%3C/svg%3E") no-repeat right bottom;
		opacity: 0.5;
		transition: opacity 0.15s;
	}
	.resize-handle:hover { opacity: 1; }
</style>
