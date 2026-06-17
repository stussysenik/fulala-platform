<!--
  MenuItemHistory — the time-travel viewer for a single menu item.

  Subscribes live to the append-only provenance log (provenance.getItemHistory)
  and renders every revision newest-first: what changed (field chips), who, when,
  and the full snapshot of that version (text + price + the image as it looked).
  "Restore" re-applies a past snapshot via menuAdmin.restoreMenuItem — which is
  itself recorded as a new revision, so nothing is ever lost.
-->
<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '$canonical/_generated/api';
	import type { Id } from '$canonical/_generated/dataModel';
	import { createEventDispatcher } from 'svelte';

	export let menuItemId: Id<'menuItems'>;
	export let itemName = '';

	const dispatch = createEventDispatcher<{ close: void; restored: { revision: number } }>();

	$: historyQuery = browser
		? useQuery(api.provenance.getItemHistory, { menuItemId })
		: null;
	$: history = ($historyQuery ?? []) as any[];
	$: latestRevision = history.length ? Math.max(...history.map((h) => h.revision)) : 0;

	const restore = browser ? useMutation(api.menuAdmin.restoreMenuItem) : null;

	let expanded: number | null = null;
	let busy = false;
	let error = '';

	function toggle(rev: number) {
		expanded = expanded === rev ? null : rev;
	}

	function fmtTime(ms: number): string {
		try {
			return new Date(ms).toLocaleString('cs-CZ', {
				day: '2-digit',
				month: '2-digit',
				year: 'numeric',
				hour: '2-digit',
				minute: '2-digit',
			});
		} catch {
			return String(ms);
		}
	}

	function fmtKc(haler: unknown): string {
		const n = typeof haler === 'number' ? haler : 0;
		return `${(n / 100).toFixed(0)} Kč`;
	}

	const changeMeta: Record<string, { label: string; color: string }> = {
		created: { label: 'Created', color: '#16a34a' },
		updated: { label: 'Updated', color: '#2563eb' },
		restored: { label: 'Restored', color: '#9333ea' },
		deleted: { label: 'Deleted', color: '#dc2626' },
	};

	async function handleRestore(rev: number) {
		if (!restore || busy) return;
		busy = true;
		error = '';
		try {
			const res = await restore({ menuItemId, revision: rev });
			dispatch('restored', { revision: res?.revision ?? rev });
		} catch (e) {
			error = e instanceof Error ? e.message : 'Restore failed';
		} finally {
			busy = false;
		}
	}
</script>

<div class="history-backdrop" on:click={() => dispatch('close')} role="presentation">
	<aside
		class="history-panel"
		on:click|stopPropagation
		role="dialog"
		aria-label="Version history"
	>
		<header class="panel-header">
			<div>
				<h2>Version history</h2>
				<p class="item-name">{itemName}</p>
			</div>
			<button class="close-btn" on:click={() => dispatch('close')} aria-label="Close">✕</button>
		</header>

		{#if error}
			<p class="error">{error}</p>
		{/if}

		{#if history.length === 0}
			<p class="empty">No changes recorded yet.</p>
		{:else}
			<ol class="timeline">
				{#each history as rev (rev._id)}
					{@const meta = changeMeta[rev.changeType] ?? { label: rev.changeType, color: '#666' }}
					<li class="entry">
						<div class="entry-line" style:--dot={meta.color}>
							<button class="entry-main" on:click={() => toggle(rev.revision)}>
								<span class="rev-badge" style:background={meta.color}>v{rev.revision}</span>
								<span class="change-label" style:color={meta.color}>{meta.label}</span>
								{#if rev.restoredFrom}
									<span class="from-tag">from v{rev.restoredFrom}</span>
								{/if}
								<span class="time">{fmtTime(rev.createdAt)}</span>
								{#if rev.editor}<span class="editor">· {rev.editor}</span>{/if}
							</button>
							{#if rev.revision !== latestRevision && rev.changeType !== 'deleted'}
								<button
									class="restore-btn"
									disabled={busy}
									on:click={() => handleRestore(rev.revision)}
								>
									Restore
								</button>
							{:else if rev.revision === latestRevision}
								<span class="current-tag">current</span>
							{/if}
						</div>

						{#if rev.changedFields && rev.changedFields.length}
							<div class="chips">
								{#each rev.changedFields as field}
									<span class="chip">{field}</span>
								{/each}
							</div>
						{/if}

						{#if rev.note}<p class="note">{rev.note}</p>{/if}

						{#if expanded === rev.revision}
							<div class="snapshot">
								{#if rev.imageUrl}
									<img class="snap-img" src={rev.imageUrl} alt={rev.snapshot?.name ?? itemName} />
								{:else}
									<div class="snap-img placeholder">no image</div>
								{/if}
								<dl class="snap-fields">
									<div><dt>Name</dt><dd>{rev.snapshot?.name ?? '—'}</dd></div>
									{#if rev.snapshot?.nameLocal}
										<div><dt>Local</dt><dd>{rev.snapshot.nameLocal}</dd></div>
									{/if}
									{#if rev.snapshot?.nameChinese}
										<div><dt>中文</dt><dd>{rev.snapshot.nameChinese}</dd></div>
									{/if}
									<div><dt>Price</dt><dd>{fmtKc(rev.snapshot?.price)}</dd></div>
									<div>
										<dt>Available</dt>
										<dd>{rev.snapshot?.isAvailable ? 'Yes' : 'No'}</dd>
									</div>
									{#if rev.snapshot?.description}
										<div><dt>Description</dt><dd>{rev.snapshot.description}</dd></div>
									{/if}
								</dl>
							</div>
						{/if}
					</li>
				{/each}
			</ol>
		{/if}
	</aside>
</div>

<style>
	.history-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.4);
		display: flex;
		justify-content: flex-end;
		z-index: 200;
	}
	.history-panel {
		width: min(460px, 100%);
		height: 100%;
		background: #fff;
		box-shadow: -8px 0 30px rgba(0, 0, 0, 0.15);
		display: flex;
		flex-direction: column;
		overflow-y: auto;
		animation: slide-in 0.22s ease;
	}
	@keyframes slide-in {
		from {
			transform: translateX(100%);
		}
		to {
			transform: translateX(0);
		}
	}
	.panel-header {
		position: sticky;
		top: 0;
		background: #fff;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 1.25rem;
		border-bottom: 1px solid #eee;
	}
	.panel-header h2 {
		margin: 0;
		font-size: 1.1rem;
	}
	.item-name {
		margin: 0.25rem 0 0;
		color: #666;
		font-size: 0.9rem;
	}
	.close-btn {
		border: none;
		background: rgba(0, 0, 0, 0.05);
		width: 32px;
		height: 32px;
		border-radius: 50%;
		cursor: pointer;
		font-size: 1rem;
	}
	.error {
		margin: 0.75rem 1.25rem 0;
		color: #dc2626;
		font-size: 0.85rem;
	}
	.empty {
		padding: 2rem 1.25rem;
		color: #999;
		text-align: center;
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0.75rem 1.25rem 2rem;
	}
	.entry {
		border-left: 2px solid #eee;
		padding: 0 0 1.1rem 1rem;
		margin-left: 0.5rem;
		position: relative;
	}
	.entry-line {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.entry-line::before {
		content: '';
		position: absolute;
		left: -7px;
		top: 6px;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--dot, #999);
		border: 2px solid #fff;
	}
	.entry-main {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		flex-wrap: wrap;
		background: none;
		border: none;
		padding: 0;
		cursor: pointer;
		text-align: left;
		flex: 1;
	}
	.rev-badge {
		color: #fff;
		font-size: 0.65rem;
		font-weight: 700;
		padding: 1px 6px;
		border-radius: 4px;
	}
	.change-label {
		font-weight: 700;
		font-size: 0.85rem;
	}
	.from-tag {
		font-size: 0.7rem;
		color: #9333ea;
		background: rgba(147, 51, 234, 0.1);
		padding: 1px 6px;
		border-radius: 4px;
	}
	.time {
		font-size: 0.75rem;
		color: #888;
	}
	.editor {
		font-size: 0.75rem;
		color: #aaa;
	}
	.restore-btn {
		border: 1px solid #9333ea;
		color: #9333ea;
		background: #fff;
		font-size: 0.75rem;
		font-weight: 600;
		padding: 4px 10px;
		border-radius: 6px;
		cursor: pointer;
		flex-shrink: 0;
	}
	.restore-btn:hover:not(:disabled) {
		background: #9333ea;
		color: #fff;
	}
	.restore-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.current-tag {
		font-size: 0.7rem;
		color: #16a34a;
		font-weight: 600;
		flex-shrink: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin-top: 0.4rem;
	}
	.chip {
		font-size: 0.68rem;
		background: #f1f5f9;
		color: #475569;
		padding: 2px 7px;
		border-radius: 4px;
		font-family: ui-monospace, monospace;
	}
	.note {
		margin: 0.4rem 0 0;
		font-size: 0.78rem;
		color: #777;
		font-style: italic;
	}
	.snapshot {
		margin-top: 0.6rem;
		display: flex;
		gap: 0.75rem;
		background: #fafafa;
		border: 1px solid #eee;
		border-radius: 8px;
		padding: 0.6rem;
	}
	.snap-img {
		width: 72px;
		height: 72px;
		object-fit: cover;
		border-radius: 6px;
		flex-shrink: 0;
	}
	.snap-img.placeholder {
		display: flex;
		align-items: center;
		justify-content: center;
		background: #eee;
		color: #aaa;
		font-size: 0.65rem;
		text-align: center;
	}
	.snap-fields {
		margin: 0;
		display: grid;
		gap: 0.2rem;
		font-size: 0.78rem;
		flex: 1;
	}
	.snap-fields div {
		display: flex;
		gap: 0.4rem;
	}
	.snap-fields dt {
		color: #999;
		min-width: 70px;
		margin: 0;
	}
	.snap-fields dd {
		margin: 0;
		color: #333;
		font-weight: 500;
	}
</style>
