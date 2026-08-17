<script lang="ts">
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import type { Id } from '../../../../convex/_generated/dataModel';

	const floorsQ = browser ? useQuery(api.tables.listFloors) : null;
	const tablesQ = browser ? useQuery(api.tables.listTables) : null;
	const codesQ = browser ? useQuery(api.qrCodes.listAll) : null;

	$: floors = $floorsQ ?? [];
	$: tables = $tablesQ ?? [];
	$: allCodes = $codesQ ?? [];

	// Build the tree: floor -> tables -> codes
	interface TreeNode {
		id: string;
		label: string;
		type: 'root' | 'floor' | 'table' | 'qr';
		status?: string;
		isActive?: boolean;
		children: TreeNode[];
		tableId?: Id<'tables'>;
		qrCodeId?: Id<'qrCodes'>;
	}

	$: tree = buildTree(floors, tables, allCodes);

	function buildTree(floors: any[], tables: any[], codes: any[]): TreeNode {
		const codesByTable = new Map<string, any[]>();
		for (const c of codes) {
			const arr = codesByTable.get(c.tableId) ?? [];
			arr.push(c);
			codesByTable.set(c.tableId, arr);
		}

		const tablesByFloor = new Map<string, any[]>();
		for (const t of tables) {
			const arr = tablesByFloor.get(t.floorId) ?? [];
			arr.push(t);
			tablesByFloor.set(t.floorId, arr);
		}

		const floorNodes: TreeNode[] = floors.map((f) => {
			const floorTables = tablesByFloor.get(f._id) ?? [];
			return {
				id: f._id,
				label: f.name,
				type: 'floor',
				children: floorTables.map((t) => {
					const tableCodes = (codesByTable.get(t._id) ?? []).sort(
						(a, b) => Number(b.isActive) - Number(a.isActive) || b.version - a.version
					);
					return {
						id: t._id,
						label: t.label,
						type: 'table',
						status: t.status,
						tableId: t._id,
						children: tableCodes.map((c) => ({
							id: c._id,
							label: `v${c.version}`,
							type: 'qr',
							isActive: c.isActive,
							qrCodeId: c._id,
							children: [],
						})),
					};
				}),
			};
		});

		return {
			id: 'root',
			label: 'Restaurant',
			type: 'root',
			children: floorNodes,
		};
	}

	$: totalTables = tables.length;
	$: activeQrs = allCodes.filter((c) => c.isActive).length;
	$: totalScans = allCodes.reduce((sum, c) => sum + c.scansCount, 0);

	let expanded = new Set<string>();
	function toggle(id: string) {
		if (expanded.has(id)) {
			expanded.delete(id);
		} else {
			expanded.add(id);
		}
		expanded = expanded;
	}
	function isExpanded(id: string) {
		return expanded.has(id);
	}
	function expandAll() {
		const ids = new Set<string>();
		function walk(node: TreeNode) {
			if (node.children.length > 0) {
				ids.add(node.id);
				node.children.forEach(walk);
			}
		}
		walk(tree);
		expanded = expanded;
	}
	function collapseAll() {
		expanded = new Set();
	}
</script>

<div class="tree-graph">
	<div class="tree-header">
		<div class="tree-stats">
			<span class="tree-stat"><strong>{totalTables}</strong> tables</span>
			<span class="tree-stat"><strong>{activeQrs}</strong> active QR</span>
			<span class="tree-stat"><strong>{totalScans}</strong> total scans</span>
		</div>
		<div class="tree-controls">
			<button class="tree-btn" on:click={expandAll}>Expand</button>
			<button class="tree-btn" on:click={collapseAll}>Collapse</button>
			<a href="/admin/seating" class="tree-link">Manage →</a>
		</div>
	</div>

	<div class="tree-body">
		{#each tree.children as floor (floor.id)}
			<div class="tree-floor">
				<button class="tree-node floor-node" on:click={() => toggle(floor.id)}>
					<span class="tree-toggle" class:open={isExpanded(floor.id)}>
						<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
							<polyline points="6 9 12 15 18 9" />
						</svg>
					</span>
					<span class="node-icon floor-icon">
						<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
							<rect x="3" y="3" width="18" height="18" rx="2" />
							<line x1="3" y1="9" x2="21" y2="9" />
						</svg>
					</span>
					<span class="node-label">{floor.label}</span>
					<span class="node-count">{floor.children.length}</span>
				</button>

				{#if isExpanded(floor.id)}
					<div class="tree-children">
						{#each floor.children as table (table.id)}
							<div class="tree-table">
								<button
									class="tree-node table-node"
									on:click={() => toggle(table.id)}
								>
									<span class="tree-toggle" class:open={isExpanded(table.id)}>
										<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
											<polyline points="6 9 12 15 18 9" />
										</svg>
									</span>
									<span class="node-icon table-icon">
										<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
											<rect x="4" y="4" width="16" height="16" rx="2" />
										</svg>
									</span>
									<span class="node-label">{table.label}</span>
									<span class="status-dot" class:status-available={table.status === 'available'} class:status-occupied={table.status === 'occupied'} class:status-reserved={table.status === 'reserved'} class:status-cleaning={table.status === 'cleaning'}></span>
								</button>

								{#if isExpanded(table.id)}
									<div class="tree-children qr-children">
										{#each table.children as qr (qr.id)}
											<div class="tree-qr">
												<span class="tree-line"></span>
												<span class="qr-node" class:qr-active={qr.isActive} class:qr-inactive={!qr.isActive}>
													<span class="qr-icon">
														<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
															<rect x="3" y="3" width="7" height="7" />
															<rect x="14" y="3" width="7" height="7" />
															<rect x="3" y="14" width="7" height="7" />
															<rect x="14" y="14" width="3" height="3" />
														</svg>
													</span>
													<span class="qr-label">{qr.label}</span>
													<span class="qr-badge" class:badge-active={qr.isActive} class:badge-inactive={!qr.isActive}>
														{qr.isActive ? 'ON' : 'OFF'}
													</span>
												</span>
											</div>
										{:else}
											<div class="tree-qr">
												<span class="tree-line"></span>
												<span class="qr-empty">No QR codes</span>
											</div>
										{/each}
									</div>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{:else}
			<p class="tree-empty">No floors yet. Go to Seating & QR to seed your restaurant layout.</p>
		{/each}
	</div>
</div>

<style>
	.tree-graph {
		border: 1px solid var(--color-border, var(--border));
		border-radius: var(--radius-lg);
		background: var(--color-surface, var(--surface));
		overflow: hidden;
	}

	.tree-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--color-border, var(--border));
		background: rgba(0, 0, 0, 0.02);
	}

	.tree-stats {
		display: flex;
		gap: var(--space-4);
	}

	.tree-stat {
		font-size: var(--text-sm);
		color: var(--color-text-muted, var(--text-muted));
	}

	.tree-stat strong {
		color: var(--color-text, var(--text));
	}

	.tree-controls {
		display: flex;
		gap: var(--space-2);
		align-items: center;
	}

	.tree-btn {
		padding: 4px 10px;
		border: 1px solid var(--color-border, var(--border));
		border-radius: var(--radius-sm);
		background: transparent;
		font-size: var(--text-xs);
		color: var(--color-text-muted, var(--text-muted));
		cursor: pointer;
		transition: all var(--transition-fast);
	}

	.tree-btn:hover {
		background: rgba(0, 0, 0, 0.05);
		color: var(--color-text, var(--text));
	}

	.tree-link {
		font-size: var(--text-xs);
		color: var(--color-accent, var(--accent));
		text-decoration: none;
		font-weight: 500;
	}

	.tree-link:hover {
		text-decoration: underline;
	}

	.tree-body {
		padding: var(--space-3);
		max-height: 400px;
		overflow-y: auto;
	}

	.tree-floor {
		margin-bottom: var(--space-2);
	}

	.tree-node {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		border: none;
		background: transparent;
		cursor: pointer;
		width: 100%;
		text-align: left;
		border-radius: var(--radius-sm);
		transition: background var(--transition-fast);
	}

	.tree-node:hover {
		background: rgba(0, 0, 0, 0.04);
	}

	.tree-toggle {
		width: 14px;
		height: 14px;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: transform 0.15s ease;
	}

	.tree-toggle.open {
		transform: rotate(180deg);
	}

	.node-icon {
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.floor-icon {
		color: var(--color-accent, var(--accent));
	}

	.table-icon {
		color: var(--color-text-muted, var(--text-muted));
	}

	.node-label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--color-text, var(--text));
	}

	.node-count {
		font-size: var(--text-xs);
		color: var(--color-text-muted, var(--text-muted));
		background: rgba(0, 0, 0, 0.06);
		padding: 1px 6px;
		border-radius: 999px;
		margin-left: auto;
	}

	.tree-children {
		margin-left: 14px;
		border-left: 1px solid var(--color-border, var(--border));
		padding-left: var(--space-2);
	}

	.qr-children {
		margin-left: 14px;
	}

	.tree-table {
		margin-bottom: 2px;
	}

	.status-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-left: auto;
	}

	.status-available { background: #22c55e; }
	.status-occupied { background: #3b82f6; }
	.status-reserved { background: #f59e0b; }
	.status-cleaning { background: #8b5cf6; }

	.tree-qr {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 2px 0;
	}

	.tree-line {
		width: 14px;
		height: 1px;
		background: var(--color-border, var(--border));
		flex-shrink: 0;
	}

	.qr-node {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 4px 8px;
		border-radius: var(--radius-sm);
		font-size: var(--text-xs);
	}

	.qr-active {
		background: rgba(34, 197, 94, 0.08);
	}

	.qr-inactive {
		background: rgba(148, 163, 184, 0.08);
	}

	.qr-icon {
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.qr-active .qr-icon { color: #15803d; }
	.qr-inactive .qr-icon { color: #94a3b8; }

	.qr-label {
		font-weight: 500;
	}

	.qr-active .qr-label { color: #15803d; }
	.qr-inactive .qr-label { color: #94a3b8; }

	.qr-badge {
		font-size: 0.625rem;
		font-weight: 700;
		padding: 1px 4px;
		border-radius: 4px;
		letter-spacing: 0.05em;
	}

	.badge-active {
		background: rgba(34, 197, 94, 0.2);
		color: #15803d;
	}

	.badge-inactive {
		background: rgba(148, 163, 184, 0.2);
		color: #64748b;
	}

	.qr-empty {
		font-size: var(--text-xs);
		color: var(--color-text-muted, var(--text-muted));
		font-style: italic;
	}

	.tree-empty {
		font-size: var(--text-sm);
		color: var(--color-text-muted, var(--text-muted));
		text-align: center;
		padding: var(--space-4);
	}
</style>
