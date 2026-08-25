<script lang="ts">
	import { browser } from '$app/environment';
	import { t } from '../../i18n/store';
	import { openCommandPalette } from '../../stores/commandPalette';

	// The current section's name, shown in mono on the left of the bar.
	export let sectionLabel = '';

	function back() {
		if (browser) history.back();
	}
</script>

<footer class="command-bar">
	<div class="crumb">
		<span class="diamond" aria-hidden="true">◆</span>
		<span class="section">{sectionLabel}</span>
	</div>
	<div class="actions">
		<button type="button" class="bar-btn" on:click={back}>
			<span aria-hidden="true">←</span> {$t.cmdkBarBack}
		</button>
		<button type="button" class="bar-btn cmdk" on:click={openCommandPalette}>
			{$t.cmdkBarCommands}
			<kbd>⌘K</kbd>
		</button>
	</div>
</footer>

<style>
	.command-bar {
		position: fixed;
		left: 240px;
		right: 0;
		bottom: 0;
		z-index: 40;
		height: 38px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0 var(--space-4, 1rem);
		background: var(--color-surface, var(--surface, #fafafa));
		border-top: 1px solid var(--color-border, var(--border, #e5e5e5));
		font-family: var(--font-mono, 'DM Mono', monospace);
	}

	.crumb {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		min-width: 0;
	}

	.diamond {
		color: var(--color-accent, var(--accent, #2563eb));
		font-size: 0.6rem;
	}

	.section {
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--color-text-muted, var(--text-muted, #525252));
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.bar-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		border: 1px solid var(--color-border, var(--border, #e5e5e5));
		border-radius: 999px;
		background: transparent;
		color: var(--color-text-muted, var(--text-muted, #525252));
		font-family: inherit;
		font-size: 0.6875rem;
		letter-spacing: 0.04em;
		padding: 0.2rem 0.6rem;
		cursor: pointer;
		transition: all var(--transition-fast, 120ms);
	}

	.bar-btn:hover {
		color: var(--color-text, var(--text, #1a1a1a));
		border-color: var(--color-text-muted, var(--text-muted, #525252));
	}

	.cmdk {
		color: var(--color-text, var(--text, #1a1a1a));
	}

	.bar-btn kbd {
		font-family: inherit;
		font-size: 0.625rem;
		color: var(--color-accent, var(--accent, #2563eb));
		border: 1px solid currentColor;
		border-radius: var(--radius-sm, 0.375rem);
		padding: 0 4px;
		line-height: 1.3;
	}

	@media (max-width: 768px) {
		.command-bar {
			left: 0;
		}
	}

	@media print {
		.command-bar {
			display: none;
		}
	}
</style>
