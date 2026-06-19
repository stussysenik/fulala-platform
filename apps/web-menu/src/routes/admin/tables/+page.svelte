<script lang="ts">
	/**
	 * Tables & QR admin. Define the restaurant's physical tables; each gets an
	 * opaque QR token. The QR encodes `/order?t=<token>` — scanning it opens the
	 * ordering page locked to that table. Rotate a token to invalidate a leaked
	 * printout without renumbering the floor.
	 */
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import QrCode from '$lib/components/qr/QrCode.svelte';

	const tablesQuery = browser ? useQuery(api.tables.listTables, {}) : null;
	$: tables = tablesQuery ? ($tablesQuery ?? []) : [];

	const createTable = browser ? useMutation(api.tables.createTable) : null;
	const bulkCreate = browser ? useMutation(api.tables.bulkCreate) : null;
	const updateTable = browser ? useMutation(api.tables.updateTable) : null;
	const setActive = browser ? useMutation(api.tables.setActive) : null;
	const rotateToken = browser ? useMutation(api.tables.rotateToken) : null;
	const deleteTable = browser ? useMutation(api.tables.deleteTable) : null;

	// New-table form.
	let newLabel = '';
	let newSeats: number | null = null;
	let newArea = '';
	let bulkCount = 10;
	let busy = false;

	$: origin = browser ? $page.url.origin : '';
	const orderUrl = (token: string) => `${origin}/order?t=${token}`;

	async function handleAdd() {
		if (!createTable || !newLabel.trim()) return;
		busy = true;
		try {
			await createTable({
				label: newLabel.trim(),
				seats: newSeats ?? undefined,
				area: newArea.trim() || undefined
			});
			newLabel = '';
			newSeats = null;
			newArea = '';
		} finally {
			busy = false;
		}
	}

	async function handleBulk() {
		if (!bulkCreate || bulkCount < 1) return;
		busy = true;
		try {
			const added = await bulkCreate({ count: bulkCount });
			if (added === 0) alert('No tables added — those labels already exist.');
		} finally {
			busy = false;
		}
	}

	async function handleRename(table: { _id: string; label: string }) {
		const next = prompt('Rename table', table.label);
		if (next && next.trim() && next.trim() !== table.label && updateTable) {
			await updateTable({ id: table._id as any, label: next.trim() });
		}
	}

	async function handleRotate(id: string) {
		if (!rotateToken) return;
		if (!confirm('Rotate this QR? The current printed code will stop working.')) return;
		await rotateToken({ id: id as any });
	}

	async function handleDelete(id: string, label: string) {
		if (!deleteTable) return;
		if (!confirm(`Delete table "${label}"? This cannot be undone.`)) return;
		await deleteTable({ id: id as any });
	}

	async function copyUrl(token: string) {
		try {
			await navigator.clipboard.writeText(orderUrl(token));
		} catch {
			/* clipboard may be blocked; ignore */
		}
	}
</script>

<svelte:head>
	<title>Tables & QR | Fulala Admin</title>
</svelte:head>

<div class="page">
	<header class="page-head">
		<div>
			<h1>Tables &amp; QR</h1>
			<p class="sub">Each table has a QR that opens the order page locked to it.</p>
		</div>
		<a class="print-link" href="/admin/tables/print" target="_blank" rel="noopener">
			Print QR sheet →
		</a>
	</header>

	<section class="creator">
		<form class="add-form" on:submit|preventDefault={handleAdd}>
			<span class="field-label">Add a table</span>
			<div class="add-row">
				<input class="inp" placeholder="Label (e.g. 12)" bind:value={newLabel} />
				<input class="inp small" type="number" min="1" placeholder="Seats" bind:value={newSeats} />
				<input class="inp" placeholder="Area (optional)" bind:value={newArea} />
				<button class="btn primary" type="submit" disabled={busy || !newLabel.trim()}>Add</button>
			</div>
		</form>

		<form class="bulk-form" on:submit|preventDefault={handleBulk}>
			<span class="field-label">Quick set-up</span>
			<div class="add-row">
				<input class="inp small" type="number" min="1" max="200" bind:value={bulkCount} />
				<button class="btn" type="submit" disabled={busy}>Create tables 1–{bulkCount}</button>
			</div>
		</form>
	</section>

	{#if tables.length === 0}
		<div class="empty">No tables yet. Add one above, or use quick set-up.</div>
	{:else}
		<div class="grid">
			{#each tables as table (table._id)}
				<div class="card" class:inactive={!table.active}>
					<div class="card-top">
						<div class="label-block">
							<span class="t-label">Table {table.label}</span>
							{#if table.area}<span class="t-area">{table.area}</span>{/if}
							{#if table.seats}<span class="t-seats">{table.seats} seats</span>{/if}
						</div>
						{#if !table.active}<span class="badge off">Disabled</span>{/if}
					</div>

					<div class="qr-wrap">
						<QrCode value={orderUrl(table.token)} size={150} />
					</div>

					<button class="url" title="Copy order link" on:click={() => copyUrl(table.token)}>
						/order?t={table.token}
					</button>

					<div class="actions">
						<button class="mini" on:click={() => handleRename(table)}>Rename</button>
						<button class="mini" on:click={() => handleRotate(table._id)}>Rotate QR</button>
						<button
							class="mini"
							on:click={() => setActive && setActive({ id: table._id as any, active: !table.active })}
						>
							{table.active ? 'Disable' : 'Enable'}
						</button>
						<button class="mini danger" on:click={() => handleDelete(table._id, table.label)}>
							Delete
						</button>
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.page {
		max-width: 1100px;
		margin: 0 auto;
	}
	.page-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-3);
		margin-bottom: var(--space-5);
	}
	h1 {
		font-family: 'Cormorant Garamond', Georgia, serif;
		font-size: 2rem;
		margin: 0;
		color: var(--color-text, #2c2c2c);
	}
	.sub {
		margin: 4px 0 0;
		color: var(--color-text-muted, #6b6b6b);
		font-size: 0.9rem;
	}
	.print-link {
		font-family: 'DM Mono', monospace;
		font-size: 0.8rem;
		color: var(--color-accent, #e83636);
		text-decoration: none;
		border: 1px solid currentColor;
		padding: 8px 14px;
		border-radius: 8px;
		white-space: nowrap;
	}
	.creator {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-4);
		padding: var(--space-4);
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e8e8e4);
		border-radius: 12px;
		margin-bottom: var(--space-5);
	}
	.field-label {
		display: block;
		font-family: 'DM Mono', monospace;
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--color-text-muted, #6b6b6b);
		margin-bottom: 8px;
	}
	.add-row {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
	}
	.inp {
		padding: 8px 10px;
		border: 1px solid var(--color-border, #e8e8e4);
		border-radius: 8px;
		font-size: 0.9rem;
		min-width: 140px;
	}
	.inp.small {
		min-width: 80px;
		width: 90px;
	}
	.inp:focus {
		outline: none;
		border-color: var(--color-accent, #e83636);
	}
	.btn {
		padding: 8px 16px;
		border: 1px solid var(--color-border, #e8e8e4);
		background: #fff;
		border-radius: 8px;
		font-size: 0.9rem;
		font-weight: 600;
		cursor: pointer;
	}
	.btn.primary {
		background: var(--color-accent, #e83636);
		color: #fff;
		border-color: var(--color-accent, #e83636);
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.empty {
		padding: var(--space-6);
		text-align: center;
		color: var(--color-text-muted, #6b6b6b);
		background: var(--color-surface, #fff);
		border: 1px dashed var(--color-border, #e8e8e4);
		border-radius: 12px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: var(--space-4);
	}
	.card {
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e8e8e4);
		border-radius: 12px;
		padding: var(--space-4);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
	}
	.card.inactive {
		opacity: 0.6;
	}
	.card-top {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		width: 100%;
	}
	.label-block {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.t-label {
		font-family: 'Cormorant Garamond', Georgia, serif;
		font-size: 1.35rem;
		font-weight: 600;
		color: var(--color-text, #2c2c2c);
	}
	.t-area,
	.t-seats {
		font-size: 0.72rem;
		color: var(--color-text-muted, #6b6b6b);
	}
	.badge.off {
		font-size: 0.65rem;
		background: rgba(220, 38, 38, 0.1);
		color: #b91c1c;
		padding: 2px 8px;
		border-radius: 10px;
		font-weight: 700;
	}
	.qr-wrap {
		padding: 8px;
		border: 1px solid var(--color-border, #e8e8e4);
		border-radius: 8px;
	}
	.url {
		font-family: 'DM Mono', monospace;
		font-size: 0.65rem;
		color: var(--color-text-muted, #6b6b6b);
		background: none;
		border: none;
		cursor: pointer;
		word-break: break-all;
		text-align: center;
	}
	.url:hover {
		color: var(--color-accent, #e83636);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		justify-content: center;
	}
	.mini {
		font-size: 0.72rem;
		padding: 5px 9px;
		border: 1px solid var(--color-border, #e8e8e4);
		background: #fff;
		border-radius: 6px;
		cursor: pointer;
	}
	.mini:hover {
		border-color: var(--color-accent, #e83636);
		color: var(--color-accent, #e83636);
	}
	.mini.danger:hover {
		border-color: #dc2626;
		color: #dc2626;
	}
</style>
