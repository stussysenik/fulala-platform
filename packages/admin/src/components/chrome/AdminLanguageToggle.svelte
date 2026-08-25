<script lang="ts">
	/**
	 * Admin-scoped language toggle (cs → en → zh). Independent of either app's
	 * guest-facing language — it writes to the admin i18n store's own storage key.
	 */
	import { lang, toggleLang } from '../../i18n/store';

	const labels: Record<string, string> = { cs: 'CZ', en: 'EN', zh: '中文' };
</script>

<button
	type="button"
	class="lang-toggle"
	onclick={toggleLang}
	aria-label="Switch language"
	title="{$lang === 'cs' ? 'Switch to English' : $lang === 'en' ? '切换到中文' : 'Přepnout do češtiny'}"
>
	{#each ['cs', 'en', 'zh'] as l (l)}
		<span class="lang-option" class:active={$lang === l}>{labels[l]}</span>
	{/each}
</button>

<style>
	.lang-toggle {
		display: inline-flex;
		align-items: center;
		gap: 0.05rem;
		padding: 0.2rem 0.4rem;
		border: 1px solid var(--color-border, #e8e8e4);
		border-radius: 1rem;
		background: var(--color-surface, #fff);
		cursor: pointer;
		font-size: 0.65rem;
		font-weight: 600;
		letter-spacing: 0.04em;
	}

	.lang-option {
		padding: 0.05rem 0.35rem;
		border-radius: 0.8rem;
		color: var(--color-text-muted, #6b6b6b);
		transition: all 120ms ease;
	}

	.lang-option.active {
		background: var(--color-text, #1a1a1a);
		color: var(--color-surface, #fff);
	}
</style>
