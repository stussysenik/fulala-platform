<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery, useAdminMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { t } from '$lib/i18n/store';

	// --- Time formatting -----------------------------------------------------
	function timeAgo(ms: number, now: number): string {
		const diff = now - ms;
		if (diff < 60_000) return 'just now';
		if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
		if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
		return `${Math.floor(diff / 86_400_000)}d ago`;
	}

	function fmtTime(ms: number): string {
		return new Date(ms).toLocaleString(undefined, {
			day: 'numeric',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit',
		});
	}

	const lastSyncQuery = browser ? useQuery(api.menuSyncLog.lastSync, {}) : null;
	const overridesQuery = browser ? useQuery(api.menuItems.activeOverrides, {}) : null;
	const syncNow = browser ? useAdminMutation(api.menuSync.runMenuSync) : null;

	let syncing = false;
	let syncError = '';

	async function triggerSync() {
		if (syncing || !syncNow) return;
		syncing = true;
		syncError = '';
		try {
			await syncNow({});
		} catch (e) {
			syncError = e instanceof Error ? e.message : 'Sync failed';
		} finally {
			syncing = false;
		}
	}

	$: last = $lastSyncQuery ?? null;
	$: overrides = $overridesQuery ?? [];
	$: isFailed = last?.status === 'failed' || last?.status === 'invalid';
	$: statusText = last ? statusLabel(last.status) : $t.acSyncNever;

	function statusLabel(status: string): string {
		const key = (status === 'succeeded' ? 'acSyncStatusSucceeded'
			: status === 'unchanged' ? 'acSyncStatusUnchanged'
			: status === 'failed' ? 'acSyncStatusFailed'
			: status === 'invalid' ? 'acSyncStatusInvalid'
			: 'acSyncNever') as keyof typeof $t;
		return $t[key];
	}
</script>

<div class="sync-panel" data-failed={isFailed}>
	<div class="sync-head">
		<h2>{$t.acSyncTitle}</h2>
		<button class="btn-sync" disabled={syncing} on:click={triggerSync}>
			{syncing ? $t.acSyncSyncing : $t.acSyncSyncNow}
		</button>
	</div>

	{#if isFailed}
		<div class="sync-banner" role="alert">
			<span class="dot fail"></span>
			<span>{statusText}</span>
			{#if last}<span class="muted"> · {fmtTime(last.syncedAt)}</span>{/if}
			{#if last?.error}<span class="err-detail">{last.error}</span>{/if}
		</div>
	{/if}

	<div class="sync-stats">
		<div class="stat">
			<span class="stat-label">{$t.acSyncLast}</span>
			<span class="stat-value">{last ? timeAgo(last.syncedAt, Date.now()) : $t.acSyncNever}</span>
		</div>
		<div class="stat">
			<span class="stat-label">{$t.acSyncStatus}</span>
			<span class="stat-value status-pill" data-status={last?.status ?? 'never'}>{statusText}</span>
		</div>
		<div class="stat">
			<span class="stat-label">{$t.acSyncItems}</span>
			<span class="stat-value">{last?.itemCount ?? '—'}</span>
		</div>
	</div>

	{#if last && (last.created > 0 || last.updated > 0 || last.archived > 0)}
		<div class="sync-detail">
			{#if last.created > 0}<span class="detail created">+{$t.acSyncCreated}: {last.created}</span>{/if}
			{#if last.updated > 0}<span class="detail updated">~{$t.acSyncUpdated}: {last.updated}</span>{/if}
			{#if last.archived > 0}<span class="detail archived">−{$t.acSyncArchived}: {last.archived}</span>{/if}
		</div>
	{/if}

	{#if syncError}
		<div class="sync-error" role="alert">{syncError}</div>
	{/if}

	<div class="sync-overrides">
		<h3>{$t.acSyncOverrides}</h3>
		{#if overrides.length === 0}
			<p class="muted empty">{$t.acSyncOverridesEmpty}</p>
		{:else}
			<ul>
				{#each overrides as o (o._id)}
					<li>
						<span class="override-item">{o.itemName ?? '—'}</span>
						<span class="override-meta">
							{o.reason}
							{#if o.userName}<span class="muted"> {$t.acSyncOverrideBy} {o.userName}</span>{/if}
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>

<style lang="scss">
	.sync-panel {
		background: white;
		border: 1px solid #e7e5e4;
		border-radius: 0.75rem;
		padding: 1rem;
		margin-bottom: 1.5rem;
	}
	.sync-panel[data-failed='true'] {
		border-color: #fda4af;
		background: #fff5f5;
	}
	.sync-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.75rem;
	}
	.sync-head h2 {
		font-size: 1rem;
		font-weight: 600;
		color: #2c2c2c;
	}
	.btn-sync {
		padding: 0.375rem 0.875rem;
		background: #2c2c2c;
		color: white;
		border: none;
		border-radius: 0.375rem;
		font-size: 0.8125rem;
		font-weight: 500;
		cursor: pointer;
	}
	.btn-sync:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.sync-banner {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0.75rem;
		background: #fff1f2;
		border: 1px solid #fecdd3;
		border-radius: 0.5rem;
		font-size: 0.8125rem;
		color: #be123c;
		margin-bottom: 0.75rem;
	}
	.dot.fail {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #dc2626;
		flex-shrink: 0;
	}
	.err-detail {
		display: block;
		width: 100%;
		margin-top: 0.25rem;
		font-size: 0.75rem;
		color: #9f1239;
	}
	.sync-stats {
		display: flex;
		gap: 1.5rem;
		margin-bottom: 0.5rem;
	}
	.stat {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}
	.stat-label {
		font-size: 0.6875rem;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		color: #6b6b6b;
	}
	.stat-value {
		font-size: 0.875rem;
		font-weight: 600;
		color: #2c2c2c;
	}
	.status-pill {
		display: inline-block;
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 500;
	}
	.status-pill[data-status='succeeded'],
	.status-pill[data-status='unchanged'] {
		background: #f0fdf4;
		color: #166534;
	}
	.status-pill[data-status='failed'],
	.status-pill[data-status='invalid'] {
		background: #fff1f2;
		color: #be123c;
	}
	.sync-detail {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
		font-size: 0.75rem;
		margin-bottom: 0.5rem;
	}
	.detail.created { color: #166534; }
	.detail.updated { color: #92400e; }
	.detail.archived { color: #6b6b6b; }
	.sync-error {
		padding: 0.375rem 0.5rem;
		background: #fef2f2;
		border-radius: 0.375rem;
		font-size: 0.75rem;
		color: #dc2626;
		margin-bottom: 0.5rem;
	}
	.sync-overrides {
		border-top: 1px solid #e7e5e4;
		padding-top: 0.75rem;
	}
	.sync-overrides h3 {
		font-size: 0.8125rem;
		font-weight: 600;
		color: #2c2c2c;
		margin-bottom: 0.375rem;
	}
	.sync-overrides ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.sync-overrides li {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.8125rem;
		padding: 0.25rem 0;
	}
	.override-item { font-weight: 500; color: #2c2c2c; }
	.override-meta { color: #6b6b6b; text-align: right; }
	.muted { color: #6b6b6b; }
	.empty { font-size: 0.8125rem; font-style: italic; }
</style>
