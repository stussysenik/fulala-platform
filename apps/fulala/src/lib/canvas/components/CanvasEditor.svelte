<script lang="ts">
	/**
	 * CanvasEditor — the artist surface. Wraps the deliverable (CanvasRenderer)
	 * with editing chrome: a layers rail, the live canvas with a selection box
	 * that ANIMATES between nodes (so the eye never re-hunts), and a declarative
	 * inspector driven by properties.ts. Direct manipulation (drag/resize) in
	 * canvas mode; precise numeric geometry always. Persistence is delegated via
	 * callbacks, so the editor stays decoupled from Convex.
	 *
	 * Three anchored columns, nothing reflows on selection — motion replaces
	 * layout travel (FLIP on the layer list, a transitioned selection box).
	 */
	import { tick, afterUpdate } from 'svelte';
	import { flip } from 'svelte/animate';
	import { fade } from 'svelte/transition';
	import CanvasRenderer from './CanvasRenderer.svelte';
	import FitStage from './FitStage.svelte';
	import PreviewStage from '$lib/components/locked/PreviewStage.svelte';
	import type { CanvasDoc, CanvasNode, LayoutMode, NodeType } from '../document';
	import { createNode, overflowNodes, uniqueNodeId } from '../document';
	import { PAGE_FORMATS, getFormatOrDefault } from '../formats';
	import { fieldsFor, sharedFieldsFor } from '../properties';
	import { styleForRole, type TypeRole } from '../typography';
	import type { MenuDataSource } from '../data';
	import { isLocked, transition, type EditorPhase } from '../machine';
	import { createHistory } from '../history';

	export let doc: CanvasDoc;
	export let data: MenuDataSource;
	export let onSave: ((d: CanvasDoc) => void) | undefined = undefined;
	export let onPublish: ((d: CanvasDoc) => void) | undefined = undefined;
	/**
	 * Persist a SHARED menu-item edit (title, etc.). Writes the Convex menuItems
	 * record, so it propagates to every screen + the public menu. Left undefined
	 * (e.g. offline demo) disables shared editing — the inspector shows the
	 * fields read-only.
	 */
	export let onEditMenuItem: ((menuItemId: string, patch: Record<string, unknown>) => void | Promise<void>) | undefined = undefined;
	export let saveLabel = 'Up to date';

	let phase: EditorPhase = 'editing';
	let selectedId: string | null = null;

	$: format = getFormatOrDefault(doc.formatId);
	$: selected = doc.nodes.find((n) => n.id === selectedId) ?? null;
	$: overflow = overflowNodes(doc, format);
	$: locked = isLocked(phase);

	const ADD_TYPES: NodeType[] = ['text', 'foodGrid', 'foodItem', 'banner', 'image', 'shape'];
	const NODE_LABEL: Record<NodeType, string> = {
		text: 'Text', foodGrid: 'Food grid', foodItem: 'Dish', banner: 'Banner',
		image: 'Image', shape: 'Shape', section: 'Section',
	};

	// --- Edit history (in-session undo/redo) -----------------------------------
	// Every mutation funnels through commit(), so commit() is the single place
	// that records a snapshot. Undo/redo assign `doc` directly via applySnapshot,
	// bypassing commit so a restore is not itself recorded. A `coalesceKey` folds
	// a continuous gesture (one drag, one burst of typing) into a single step.
	const history = createHistory(doc);

	function applySnapshot(d: CanvasDoc | null) {
		if (d) doc = d;
	}
	function undo() {
		applySnapshot(history.undo());
	}
	function redo() {
		applySnapshot(history.redo());
	}

	// --- Mutation helpers (immutable doc updates trigger Svelte + autosave) -----
	function commit(nodes: CanvasNode[], coalesceKey?: string) {
		doc = { ...doc, nodes };
		history.push(doc, coalesceKey);
	}
	function patchNode(id: string, patch: Partial<CanvasNode>, coalesceKey?: string) {
		commit(
			doc.nodes.map((n) => (n.id === id ? ({ ...n, ...patch } as CanvasNode) : n)),
			coalesceKey,
		);
	}
	function getPath(node: CanvasNode, path: string): unknown {
		if (path.includes('.')) {
			const [a, b] = path.split('.');
			return (node as Record<string, any>)[a]?.[b];
		}
		return (node as unknown as Record<string, unknown>)[path];
	}
	function setPath(id: string, path: string, value: unknown) {
		const node = doc.nodes.find((n) => n.id === id);
		if (!node) return;
		// Continuous typing into one field collapses to a single undo step; the
		// field's on:change (blur/commit) seals it so a later edit is a new step.
		const key = `field:${id}.${path}`;
		if (path === 'role') {
			patchNode(id, { role: value as TypeRole, style: styleForRole(value as TypeRole) } as Partial<CanvasNode>, key);
			return;
		}
		if (path.includes('.')) {
			const [a, b] = path.split('.');
			const sub = { ...((node as Record<string, any>)[a] ?? {}), [b]: value };
			patchNode(id, { [a]: sub } as Partial<CanvasNode>, key);
			return;
		}
		patchNode(id, { [path]: value } as Partial<CanvasNode>, key);
	}

	function addNode(type: NodeType) {
		const id = uniqueNodeId(doc, type);
		const node = createNode(type, { id });
		if (doc.mode === 'canvas') {
			node.x = Math.round((format.px.width - node.w) / 2);
			node.y = 80;
			node.z = doc.nodes.length;
		} else {
			node.z = doc.nodes.length;
		}
		commit([...doc.nodes, node]);
		selectedId = id;
	}
	function deleteNode(id: string) {
		commit(doc.nodes.filter((n) => n.id !== id));
		if (selectedId === id) selectedId = null;
	}
	function moveLayer(id: string, delta: number) {
		const i = doc.nodes.findIndex((n) => n.id === id);
		const j = i + delta;
		if (i < 0 || j < 0 || j >= doc.nodes.length) return;
		const nodes = [...doc.nodes];
		[nodes[i], nodes[j]] = [nodes[j], nodes[i]];
		nodes.forEach((n, k) => (n.z = k));
		commit(nodes);
	}
	function toggleVisible(id: string) {
		const n = doc.nodes.find((x) => x.id === id);
		if (n) patchNode(id, { visible: !n.visible });
	}

	function setMode(mode: LayoutMode) {
		doc = { ...doc, mode };
		history.push(doc);
	}
	function setFormat(formatId: string) {
		doc = { ...doc, formatId };
		history.push(doc);
	}

	// --- Selection box: measured from the live DOM, animated via CSS ----------
	let stageEl: HTMLDivElement;
	let scale = 0;
	let selBox: { x: number; y: number; w: number; h: number } | null = null;

	function measure() {
		if (!stageEl || !selectedId) {
			selBox = null;
			return;
		}
		const el = stageEl.querySelector(`[data-node-id="${selectedId}"]`) as HTMLElement | null;
		if (!el) {
			selBox = null;
			return;
		}
		const s = stageEl.getBoundingClientRect();
		const r = el.getBoundingClientRect();
		selBox = { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
	}
	afterUpdate(measure);

	function onStageClick(e: MouseEvent) {
		const el = (e.target as HTMLElement).closest('[data-node-id]') as HTMLElement | null;
		selectedId = el?.dataset.nodeId ?? null;
	}

	// --- Canvas-mode direct manipulation (move + SE resize) -------------------
	// Each drag gets a unique gesture key so its many intermediate moves collapse
	// to ONE undo step, yet two separate drags of the same node stay distinct.
	type Drag = { kind: 'move' | 'resize'; id: string; key: string; sx: number; sy: number; ox: number; oy: number; ow: number; oh: number };
	let drag: Drag | null = null;
	let dragSeq = 0;

	function startDrag(kind: 'move' | 'resize', e: PointerEvent) {
		if (doc.mode !== 'canvas' || !selected || locked) return;
		e.preventDefault();
		dragSeq += 1;
		drag = { kind, id: selected.id, key: `drag:${selected.id}:${dragSeq}`, sx: e.clientX, sy: e.clientY, ox: selected.x, oy: selected.y, ow: selected.w, oh: selected.h };
		window.addEventListener('pointermove', onDrag);
		window.addEventListener('pointerup', endDrag, { once: true });
	}
	function onDrag(e: PointerEvent) {
		if (!drag || !scale) return;
		const dx = Math.round((e.clientX - drag.sx) / scale);
		const dy = Math.round((e.clientY - drag.sy) / scale);
		if (drag.kind === 'move') {
			patchNode(drag.id, { x: drag.ox + dx, y: drag.oy + dy } as Partial<CanvasNode>, drag.key);
		} else {
			patchNode(drag.id, { w: Math.max(20, drag.ow + dx), h: Math.max(20, drag.oh + dy) } as Partial<CanvasNode>, drag.key);
		}
	}
	function endDrag() {
		drag = null;
		history.seal();
		window.removeEventListener('pointermove', onDrag);
	}

	// --- Phase + persistence ---------------------------------------------------
	function preview() {
		phase = transition(phase, { type: phase === 'previewing' ? 'edit' : 'preview' });
		if (phase !== 'editing') selectedId = null;
	}
	function save() {
		onSave?.(doc);
	}
	function publish() {
		onPublish?.(doc);
	}

	// --- Shared menu-item editing (writes Convex; affects every screen) --------
	// These are NOT design-local and so are intentionally absent from the undo
	// stack — "undo" of a shared change is editing the value back.
	$: foodNode = selected && selected.type === 'foodItem' ? selected : null;
	$: boundItem = foodNode && foodNode.menuItemId ? data.item(foodNode.menuItemId) : undefined;

	function sharedValue(key: string): string {
		return boundItem ? String((boundItem as unknown as Record<string, unknown>)[key] ?? '') : '';
	}

	async function editShared(menuItemId: string, label: string, key: string, e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const next = input.value;
		const prev = sharedValue(key);
		if (next === prev) return;
		const ok =
			typeof window !== 'undefined' &&
			window.confirm(`Change ${label} to “${next}” on every screen and the public menu?`);
		if (!ok) {
			input.value = prev; // cancel reverts to the stored value
			return;
		}
		await onEditMenuItem?.(menuItemId, { [key]: next });
	}

	async function selectFromLayer(id: string) {
		selectedId = id;
		await tick();
		measure();
	}

	// --- Keyboard: ⌘Z / Ctrl+Z undo, ⌘⇧Z / Ctrl+Y redo ------------------------
	function onKeydown(e: KeyboardEvent) {
		if (!(e.metaKey || e.ctrlKey) || e.isComposing) return;
		const k = e.key.toLowerCase();
		if (k === 'z' && !e.shiftKey) {
			e.preventDefault();
			undo();
		} else if ((k === 'z' && e.shiftKey) || k === 'y') {
			e.preventDefault();
			redo();
		}
	}
</script>

<svelte:window on:keydown={onKeydown} />

<div class="editor" class:locked>
	<!-- ===== Toolbar ===== -->
	<header class="toolbar">
		<input class="doc-name" bind:value={doc.name} aria-label="Document name" />

		<div class="seg" role="group" aria-label="History">
			<button title="Undo (⌘Z)" disabled={!$history.canUndo} on:click={undo}>↶</button>
			<button title="Redo (⌘⇧Z)" disabled={!$history.canRedo} on:click={redo}>↷</button>
		</div>

		<div class="seg" role="group" aria-label="Layout mode">
			{#each ['flow', 'canvas', 'document'] as m}
				<button class:on={doc.mode === m} on:click={() => setMode(m as LayoutMode)}>{m}</button>
			{/each}
		</div>

		<label class="fmt">
			<select value={doc.formatId} on:change={(e) => setFormat(e.currentTarget.value)}>
				{#each PAGE_FORMATS as f}
					<option value={f.id}>{f.label}</option>
				{/each}
			</select>
		</label>

		{#if overflow.length > 0}
			<span class="overflow" title={overflow.map((n) => n.id).join(', ')}>⚠ {overflow.length} off-frame</span>
		{:else}
			<span class="fits">✓ fits</span>
		{/if}

		<div class="spacer"></div>
		<span class="save-state">{saveLabel}</span>
		<button class="ghost" on:click={preview}>{phase === 'previewing' ? 'Edit' : 'Preview'}</button>
		<button class="ghost" on:click={save}>Save</button>
		<button class="primary" on:click={publish}>Publish to TV</button>
	</header>

	<div class="workspace">
		<!-- ===== Layers ===== -->
		<aside class="rail">
			<div class="rail-head">Layers</div>
			<ul class="layers">
				{#each doc.nodes as node (node.id)}
					<li animate:flip={{ duration: 180 }} class:sel={selectedId === node.id}>
						<button class="layer-name" on:click={() => selectFromLayer(node.id)}>
							<span class="dot dot-{node.type}"></span>{NODE_LABEL[node.type]}
						</button>
						<button class="ic" title="Visibility" on:click={() => toggleVisible(node.id)}>{node.visible ? '●' : '○'}</button>
						<button class="ic" title="Up" on:click={() => moveLayer(node.id, -1)}>↑</button>
						<button class="ic" title="Down" on:click={() => moveLayer(node.id, 1)}>↓</button>
						<button class="ic danger" title="Delete" on:click={() => deleteNode(node.id)}>✕</button>
					</li>
				{/each}
			</ul>
			<div class="add">
				{#each ADD_TYPES as t}
					<button on:click={() => addNode(t)}>+ {NODE_LABEL[t]}</button>
				{/each}
			</div>
		</aside>

		<!-- ===== Canvas ===== -->
		<div class="canvas-col">
			<!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
			<div class="stage" bind:this={stageEl} on:click={onStageClick}>
				{#if phase === 'previewing'}
					<!-- Preview routes through the shared suite viewer: Fit ⇄ 100%,
					     zoom readout, scrollable at 1:1 — same as /preview and /admin. -->
					<PreviewStage width={format.px.width} height={format.px.height}>
						<CanvasRenderer {doc} {data} guides={false} />
					</PreviewStage>
				{:else}
					<FitStage width={format.px.width} height={format.px.height} bind:scale>
						<CanvasRenderer {doc} {data} guides={!locked} />
					</FitStage>

					{#if selBox && !locked}
						<div class="selbox" style:left={`${selBox.x}px`} style:top={`${selBox.y}px`} style:width={`${selBox.w}px`} style:height={`${selBox.h}px`}>
							{#if doc.mode === 'canvas'}
								<!-- svelte-ignore a11y-no-static-element-interactions -->
								<div class="move" on:pointerdown={(e) => startDrag('move', e)}></div>
								<div class="handle se" on:pointerdown={(e) => startDrag('resize', e)}></div>
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		</div>

		<!-- ===== Inspector (anchored) ===== -->
		<aside class="rail inspector">
			<div class="rail-head">Inspector</div>
			{#if selected}
				{#key selected.id}
					<!-- svelte-ignore a11y-no-static-element-interactions -->
					<div class="fields" in:fade={{ duration: 120 }} on:focusout={() => history.seal()}>
						<div class="node-kind">{NODE_LABEL[selected.type]}</div>

						{#if doc.mode === 'canvas'}
							<div class="geom">
								{#each [['x', 'X'], ['y', 'Y'], ['w', 'W'], ['h', 'H']] as [k, lbl]}
									<label class="g">{lbl}
										<input type="number" value={(selected as any)[k]}
											on:input={(e) => patchNode(selected.id, { [k]: Number(e.currentTarget.value) })} />
									</label>
								{/each}
							</div>
						{/if}

						{#each fieldsFor(selected.type) as f (f.key)}
							<label class="field">
								<span class="lbl">{f.label}</span>
								{#if f.kind === 'role'}
									<select value={(selected as any).role}
										on:change={(e) => setPath(selected.id, 'role', e.currentTarget.value)}>
										{#each ['display', 'headline', 'subhead', 'body', 'price', 'caption', 'label'] as r}
											<option value={r}>{r}</option>
										{/each}
									</select>
								{:else if f.kind === 'textarea'}
									<textarea rows="2" value={String(getPath(selected, f.key) ?? '')}
										on:input={(e) => setPath(selected.id, f.key, e.currentTarget.value)}></textarea>
								{:else if f.kind === 'text'}
									<input type="text" value={String(getPath(selected, f.key) ?? '')}
										on:input={(e) => setPath(selected.id, f.key, e.currentTarget.value)} />
								{:else if f.kind === 'number'}
									<input type="number" min={f.min} max={f.max} value={Number(getPath(selected, f.key) ?? 0)}
										on:input={(e) => setPath(selected.id, f.key, Number(e.currentTarget.value))} />
								{:else if f.kind === 'boolean'}
									<input type="checkbox" checked={Boolean(getPath(selected, f.key))}
										on:change={(e) => setPath(selected.id, f.key, e.currentTarget.checked)} />
								{:else if f.kind === 'color'}
									<input type="text" placeholder="#rrggbb" value={String(getPath(selected, f.key) ?? '')}
										on:input={(e) => setPath(selected.id, f.key, e.currentTarget.value)} />
								{:else if f.kind === 'select'}
									<select value={String(getPath(selected, f.key) ?? '')}
										on:change={(e) => setPath(selected.id, f.key, e.currentTarget.value)}>
										{#each f.options ?? [] as o}<option value={o}>{o}</option>{/each}
									</select>
								{:else if f.kind === 'category'}
									<select value={String(getPath(selected, f.key) ?? '')}
										on:change={(e) => setPath(selected.id, f.key, e.currentTarget.value)}>
										<option value="">— pick —</option>
										{#each data.categories() as c}<option value={c.name}>{c.displayName}</option>{/each}
									</select>
								{:else if f.kind === 'menuItem'}
									<select value={String(getPath(selected, f.key) ?? '')}
										on:change={(e) => setPath(selected.id, f.key, e.currentTarget.value)}>
										<option value="">— pick —</option>
										{#each data.categories() as c}
											{#each data.itemsInCategory(c.name) as it}<option value={it.id}>{it.nameLocal || it.name}</option>{/each}
										{/each}
									</select>
								{/if}
							</label>
						{/each}

						{#if foodNode && foodNode.menuItemId}
							<div class="shared-block">
								<div class="shared-head">
									<span class="shared-dot"></span>Shared menu item
								</div>
								<p class="shared-note">Editing these changes this dish on every screen and the public menu.</p>
								{#if boundItem}
									{#each sharedFieldsFor(foodNode.type) as f (f.key)}
										<label class="field">
											<span class="lbl">{f.label}</span>
											<input type="text" value={sharedValue(f.key)}
												disabled={!onEditMenuItem}
												on:change={(e) => editShared(foodNode.menuItemId, f.label, f.key, e)} />
										</label>
									{/each}
									{#if !onEditMenuItem}
										<p class="shared-note">Read-only here (no menu connection).</p>
									{/if}
								{:else}
									<p class="shared-note">Bind a dish above to edit its shared details.</p>
								{/if}
							</div>
						{/if}
					</div>
				{/key}
			{:else}
				<p class="empty">Select a layer or click the canvas.</p>
			{/if}
		</aside>
	</div>
</div>

<style>
	.editor {
		--paper: #fcfbf8; --panel: #fff; --ink: #1c1b19; --muted: #8a857c; --faint: #b6b1a6;
		--line: #e7e4db; --line-strong: #d9d5ca; --accent: #c8412b; --accent-soft: #f7ece9; --ok: #3f7d4e;
		--mono: 'DM Mono', ui-monospace, monospace; --ui: 'Inter', system-ui, sans-serif;
		font-family: var(--ui); color: var(--ink); display: flex; flex-direction: column;
		height: 100%; min-height: 0;
	}
	/* ---- Toolbar ---- */
	.toolbar { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-bottom: 1px solid var(--line); background: var(--panel); }
	.doc-name { font: 600 15px var(--ui); border: 1px solid transparent; border-radius: 6px; padding: 4px 8px; max-width: 220px; }
	.doc-name:focus { outline: none; border-color: var(--line-strong); }
	.seg { display: inline-flex; border: 1px solid var(--line-strong); border-radius: 7px; overflow: hidden; }
	.seg button { border: none; background: var(--panel); padding: 5px 12px; font: 500 11px var(--mono); text-transform: uppercase; letter-spacing: 0.04em; cursor: pointer; color: var(--muted); }
	.seg button.on { background: var(--ink); color: var(--paper); }
	.seg button:disabled { opacity: 0.32; cursor: default; }
	.fmt select { border: 1px solid var(--line-strong); border-radius: 7px; padding: 5px 8px; font: 500 12px var(--ui); }
	.overflow { font: 500 11px var(--mono); color: var(--accent); background: var(--accent-soft); padding: 4px 8px; border-radius: 6px; }
	.fits { font: 500 11px var(--mono); color: var(--ok); }
	.spacer { flex: 1; }
	.save-state { font: 500 11px var(--mono); color: var(--faint); }
	.toolbar .ghost { border: 1px solid var(--line-strong); background: var(--panel); border-radius: 7px; padding: 6px 12px; font: 500 12px var(--ui); cursor: pointer; }
	.toolbar .primary { border: none; background: var(--accent); color: #fff; border-radius: 7px; padding: 6px 14px; font: 600 12px var(--ui); cursor: pointer; }

	/* ---- Workspace: three anchored columns ---- */
	.workspace { flex: 1; min-height: 0; display: grid; grid-template-columns: 220px 1fr 300px; gap: 0; }
	.rail { border-right: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; background: var(--panel); }
	.inspector { border-right: none; border-left: 1px solid var(--line); }
	.rail-head { font: 500 11px var(--mono); text-transform: uppercase; letter-spacing: 0.1em; color: var(--muted); padding: 12px 14px 8px; }

	.layers { list-style: none; margin: 0; padding: 0 8px; overflow: auto; flex: 1; }
	.layers li { display: flex; align-items: center; gap: 2px; border-radius: 7px; padding: 2px; }
	.layers li.sel { background: var(--accent-soft); box-shadow: inset 0 0 0 1px var(--accent); }
	.layer-name { flex: 1; display: flex; align-items: center; gap: 7px; border: none; background: none; text-align: left; padding: 6px 6px; font: 500 12px var(--ui); cursor: pointer; color: var(--ink); min-width: 0; }
	.dot { width: 8px; height: 8px; border-radius: 2px; background: var(--faint); flex-shrink: 0; }
	.dot-text { background: #2563eb; } .dot-foodGrid { background: var(--accent); } .dot-banner { background: #b45309; }
	.dot-image { background: #7c3aed; } .dot-shape { background: #0891b2; } .dot-foodItem { background: #16a34a; }
	.ic { border: none; background: none; color: var(--faint); cursor: pointer; font-size: 12px; padding: 4px 5px; border-radius: 5px; }
	.ic:hover { color: var(--ink); background: var(--paper); }
	.ic.danger:hover { color: var(--accent); }
	.add { display: flex; flex-wrap: wrap; gap: 5px; padding: 10px; border-top: 1px solid var(--line); }
	.add button { border: 1px solid var(--line-strong); background: var(--panel); border-radius: 6px; padding: 5px 8px; font: 500 11px var(--mono); cursor: pointer; }
	.add button:hover { border-color: var(--accent); color: var(--accent); }

	/* ---- Canvas ---- */
	.canvas-col { min-width: 0; min-height: 0; background: #ece9e2; padding: 16px; }
	.stage { position: relative; width: 100%; height: 100%; }
	.selbox { position: absolute; box-shadow: 0 0 0 2px var(--accent); border-radius: 2px; pointer-events: none; transition: left 0.16s ease, top 0.16s ease, width 0.16s ease, height 0.16s ease; }
	.move { position: absolute; inset: 0; pointer-events: auto; cursor: move; }
	.handle { position: absolute; width: 14px; height: 14px; background: #fff; border: 2px solid var(--accent); border-radius: 3px; pointer-events: auto; }
	.handle.se { right: -8px; bottom: -8px; cursor: nwse-resize; }

	/* ---- Inspector ---- */
	.fields { padding: 0 14px 16px; overflow: auto; display: flex; flex-direction: column; gap: 10px; }
	.node-kind { font: 600 13px var(--ui); color: var(--ink); }
	.geom { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
	.g { display: flex; align-items: center; gap: 4px; font: 500 11px var(--mono); color: var(--muted); }
	.g input { width: 100%; }
	.field { display: flex; flex-direction: column; gap: 4px; }
	.lbl { font: 500 10px var(--mono); text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
	.fields input[type='text'], .fields input[type='number'], .fields textarea, .fields select {
		border: 1px solid var(--line-strong); border-radius: 6px; padding: 6px 8px; font: 400 13px var(--ui); color: var(--ink); width: 100%; box-sizing: border-box;
	}
	.fields input:focus, .fields textarea:focus, .fields select:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
	.empty { padding: 14px; color: var(--faint); font: 400 13px var(--ui); }
	.locked .stage { pointer-events: none; }

	/* ---- Shared (menu-wide) edit block ---- */
	.shared-block { margin-top: 6px; padding: 10px; border: 1px dashed var(--accent); border-radius: 8px; background: var(--accent-soft); display: flex; flex-direction: column; gap: 8px; }
	.shared-head { display: flex; align-items: center; gap: 7px; font: 600 11px var(--mono); text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); }
	.shared-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
	.shared-note { margin: 0; font: 400 11px var(--ui); color: var(--muted); line-height: 1.4; }
	.shared-block input:disabled { opacity: 0.6; cursor: not-allowed; }
</style>
