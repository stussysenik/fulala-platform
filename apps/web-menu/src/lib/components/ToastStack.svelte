<script lang="ts">
  /**
   * Toast stack — a single fixed corner that shows quiet confirmations.
   *
   * Design: early-QQ restraint. Small, rounded, monochrome with one accent
   * color per tone. Bottom-right on desktop, bottom-center on mobile. They
   * stack upward, auto-dismiss, and can be swiped/tapped away. No sound, no
   * modal, no "click to dismiss" banner — just a whisper that the action
   * landed.
   *
   * Motion is written where the element is: fly-in from below, fade-out on
   * dismiss. Svelte's own transition — no motion library (CANON D16).
   */
  import { flip } from 'svelte/animate';
  import { fly, fade } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { toasts, dismissToast } from '$lib/stores/toast';

  const toneDot: Record<string, string> = {
    success: '#16a34a',
    error: '#dc2626',
    info: '#2563eb',
  };
</script>

{#if $toasts.length > 0}
  <div class="toast-stack" role="status" aria-live="polite">
    {#each $toasts as toast (toast.id)}
      <button
        type="button"
        class="toast"
        class:toast-success={toast.tone === 'success'}
        class:toast-error={toast.tone === 'error'}
        animate:flip={{ duration: 200 }}
        in:fly={{ y: 20, duration: 220, easing: cubicOut }}
        out:fade={{ duration: 180 }}
        style:--tone-dot={toneDot[toast.tone] ?? toneDot.info}
        on:click={() => dismissToast(toast.id)}
      >
        <span class="dot" aria-hidden="true"></span>
        <span class="msg">{toast.message}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .toast-stack {
    position: fixed;
    z-index: 9999;
    bottom: 1.25rem;
    right: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    pointer-events: none;
    max-width: min(320px, calc(100vw - 2rem));
  }

  .toast {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.6rem 0.85rem;
    background: #fff;
    border: 1px solid #e8e8e4;
    border-radius: 10px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
    font-family: 'Inter', system-ui, sans-serif;
    font-size: 0.8125rem;
    font-weight: 500;
    color: #2c2c2c;
    text-align: left;
    cursor: pointer;
    user-select: none;
    transition: box-shadow 0.15s ease, transform 0.15s ease;
    /* Reset <button> chrome */
    appearance: none;
    -webkit-appearance: none;
    margin: 0;
    line-height: 1.3;
  }

  .toast:hover {
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
  }

  .toast:active {
    transform: scale(0.98);
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: var(--ton-dot, #2563eb);
    flex-shrink: 0;
  }

  .msg {
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  /* Center on mobile, respect the safe area. */
  @media (max-width: 480px) {
    .toast-stack {
      right: 50%;
      transform: translateX(50%);
      bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
      max-width: calc(100vw - 2rem);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .toast {
      transition: none !important;
    }
  }
</style>
