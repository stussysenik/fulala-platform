<script lang="ts">
	import { tick } from 'svelte';
	import { t } from '../../i18n/store';
	import {
		commandPaletteOpen,
		closeCommandPalette,
		toggleCommandPalette,
		fuzzyMatch,
		type Command
	} from '../../stores/commandPalette';

	// Pure data in, behaviour out. The layout builds the role-filtered command
	// list (nav targets + actions); this component only searches, renders, runs.
	export let commands: Command[] = [];

	let query = '';
	let selected = 0;
	let inputEl: HTMLInputElement | null = null;

	$: open = $commandPaletteOpen;
	$: filtered = commands.filter((c) => fuzzyMatch(query, `${c.label} ${c.keywords ?? ''} ${c.group}`));
	// Clamp the cursor whenever the result set shrinks.
	$: if (selected >= filtered.length) selected = Math.max(0, filtered.length - 1);

	// Group while preserving first-seen order, so "Go to" stays above "Actions".
	$: groups = (() => {
		const order: string[] = [];
		const byGroup = new Map<string, { cmd: Command; index: number }[]>();
		filtered.forEach((cmd, index) => {
			if (!byGroup.has(cmd.group)) {
				byGroup.set(cmd.group, []);
				order.push(cmd.group);
			}
			byGroup.get(cmd.group)!.push({ cmd, index });
		});
		return order.map((label) => ({ label, items: byGroup.get(label)! }));
	})();

	// Focus the field and reset the cursor each time the palette opens.
	$: if (open) focusInput();
	async function focusInput() {
		await tick();
		inputEl?.focus();
		inputEl?.select();
	}

	function run(cmd: Command | undefined) {
		if (!cmd) return;
		closeCommandPalette();
		query = '';
		cmd.run();
	}

	// Global cmd/ctrl+K toggles the palette from anywhere in the admin chrome.
	function onWindowKeydown(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			toggleCommandPalette();
		}
	}

	// In-palette navigation. Arrow keys wrap; Enter runs; Esc dismisses.
	function onPaletteKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			closeCommandPalette();
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			selected = filtered.length ? (selected + 1) % filtered.length : 0;
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			selected = filtered.length ? (selected - 1 + filtered.length) % filtered.length : 0;
		} else if (e.key === 'Enter') {
			e.preventDefault();
			run(filtered[selected]);
		}
	}
</script>

<svelte:window on:keydown={onWindowKeydown} />

{#if open}
	<!-- Click the scrim to dismiss; the dialog stops propagation. -->
	<div
		class="scrim"
		role="presentation"
		on:click={closeCommandPalette}
		on:keydown={onPaletteKeydown}
	>
		<div
			class="palette"
			role="dialog"
			aria-modal="true"
			aria-label="Command palette"
			on:click|stopPropagation
		>
			<div class="search">
				<span class="prompt" aria-hidden="true">◆</span>
				<!-- svelte-ignore a11y-autofocus -->
				<input
					bind:this={inputEl}
					bind:value={query}
					on:keydown={onPaletteKeydown}
					placeholder={$t.cmdkPlaceholder}
					type="text"
					autocomplete="off"
					spellcheck="false"
				/>
				<kbd class="esc">ESC</kbd>
			</div>

			<div class="results">
				{#if filtered.length === 0}
					<p class="empty">{$t.cmdkEmpty}</p>
				{:else}
					{#each groups as group (group.label)}
						<div class="group">
							<p class="group-label">{group.label}</p>
							{#each group.items as { cmd, index } (cmd.id)}
								<button
									type="button"
									class="cmd"
									class:active={index === selected}
									on:click={() => run(cmd)}
									on:mousemove={() => (selected = index)}
								>
									<span class="diamond" aria-hidden="true">◆</span>
									<span class="cmd-label">{cmd.label}</span>
								</button>
							{/each}
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</div>
{/if}

<style>
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 1000;
		background: rgba(10, 10, 10, 0.4);
		backdrop-filter: blur(2px);
		display: flex;
		align-items: flex-start;
		justify-content: center;
		padding-top: 12vh;
	}

	.palette {
		width: min(560px, 92vw);
		background: var(--color-surface, var(--surface, #fff));
		border: 1px solid var(--color-border, var(--border, #e5e5e5));
		border-radius: var(--radius-lg, 0.75rem);
		box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
		overflow: hidden;
		display: flex;
		flex-direction: column;
		max-height: 64vh;
	}

	.search {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.85rem 1rem;
		border-bottom: 1px solid var(--color-border, var(--border, #e5e5e5));
	}

	.prompt {
		color: var(--color-accent, var(--accent, #2563eb));
		font-size: 0.7rem;
	}

	.search input {
		flex: 1;
		border: none;
		outline: none;
		background: transparent;
		font-size: var(--text-base, 1rem);
		color: var(--color-text, var(--text, #1a1a1a));
	}

	.esc {
		font-family: var(--font-mono, 'DM Mono', monospace);
		font-size: 0.625rem;
		letter-spacing: 0.08em;
		color: var(--color-text-muted, var(--text-muted, #525252));
		border: 1px solid var(--color-border, var(--border, #e5e5e5));
		border-radius: var(--radius-sm, 0.375rem);
		padding: 1px 5px;
	}

	.results {
		overflow-y: auto;
		padding: 0.4rem;
	}

	.empty {
		text-align: center;
		color: var(--color-text-muted, var(--text-muted, #525252));
		padding: 1.5rem 0;
		margin: 0;
		font-size: var(--text-sm, 0.875rem);
	}

	.group + .group {
		margin-top: 0.3rem;
	}

	.group-label {
		font-family: var(--font-mono, 'DM Mono', monospace);
		font-size: 0.625rem;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		color: var(--color-text-muted, var(--text-muted, #525252));
		padding: 0.4rem 0.6rem 0.2rem;
		margin: 0;
	}

	.cmd {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.5rem 0.6rem;
		border: none;
		border-radius: var(--radius-md, 0.5rem);
		background: transparent;
		color: var(--color-text, var(--text, #1a1a1a));
		font-size: var(--text-sm, 0.875rem);
		text-align: left;
		cursor: pointer;
	}

	.cmd .diamond {
		font-size: 0.55rem;
		color: transparent;
		transition: color var(--transition-fast, 120ms);
	}

	.cmd.active {
		background: var(--color-accent, var(--accent, #2563eb));
		color: #fff;
	}

	.cmd.active .diamond {
		color: #fff;
	}

	.cmd-label {
		font-family: var(--font-mono, 'DM Mono', monospace);
		letter-spacing: 0.01em;
	}
</style>
