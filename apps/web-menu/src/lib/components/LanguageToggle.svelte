<script lang="ts">
  import { lang, toggleLang, type Lang } from '$lib/i18n/store';

  const labels: Record<Lang, string> = { cs: 'CZ', en: 'EN', zh: '中' };
  const nextLabel: Record<Lang, string> = {
    cs: 'Switch to English',
    en: '切换到中文',
    zh: 'Přepnout do češtiny',
  };

  $: langs = ['cs', 'en', 'zh'] as Lang[];
</script>

<button
  class="lang-toggle"
  on:click={toggleLang}
  aria-label={nextLabel[$lang]}
  title={nextLabel[$lang]}
>
  {#each langs as l}
    <span class="lang-option" class:active={$lang === l}>{labels[l]}</span>
  {/each}
</button>

<style>
  .lang-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.15rem;
    padding: 0.25rem 0.5rem;
    border: 1px solid var(--color-border, #E8E8E4);
    border-radius: 1rem;
    background: var(--color-surface, #FFFFFF);
    cursor: pointer;
    font-family: var(--font-body, sans-serif);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    transition: border-color 200ms ease;
  }

  .lang-toggle:hover {
    border-color: var(--color-accent, #E83636);
  }

  .lang-option {
    color: var(--color-text-muted, #6B6B6B);
    transition: color 200ms ease;
    padding: 0 0.15rem;
  }

  .lang-option.active {
    color: var(--color-accent, #E83636);
  }
</style>
