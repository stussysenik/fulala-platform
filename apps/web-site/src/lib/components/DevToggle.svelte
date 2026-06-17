<!--
  DevToggle — provisional, OWNER-ONLY command palette (Cmd/Ctrl + K).

  One keystroke to jump to any surface in the Fulala suite: the public site,
  the admin console, the live-menu app, Storybook, and the local Convex backend.

  Guardrail: the whole thing lives behind `import.meta.env.DEV`, so it is
  dead-code-eliminated from any production build — it never ships. "Just for me."

  Keys: ⌘/Ctrl+K toggle · ↑/↓ move · Enter open · Esc close.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { goto } from '$app/navigation';

  const DEV = import.meta.env.DEV;

  type Resource = { label: string; url: string; type: string; group: string };

  // The entire suite, as jump targets. Ports per repo README:
  // web-site :5181 · web-menu :5180 · Storybook :6006 · Convex :3210.
  const resources: Resource[] = [
    // Apps & services
    { group: 'Apps', label: 'Web Site (fulala.cz)', url: '/', type: 'app' },
    { group: 'Apps', label: 'Web Menu (menu.fulala.cz)', url: 'http://localhost:5180', type: 'app' },
    { group: 'Apps', label: 'Storybook (Menu)', url: 'http://localhost:6006', type: 'tool' },
    { group: 'Apps', label: 'Convex backend (local)', url: 'http://127.0.0.1:3210', type: 'backend' },

    // Public pages
    { group: 'Site', label: 'Menu', url: '/menu', type: 'route' },
    { group: 'Site', label: 'Order', url: '/order', type: 'route' },
    { group: 'Site', label: 'Reservations', url: '/reservations', type: 'route' },
    { group: 'Site', label: 'Gallery', url: '/gallery', type: 'route' },
    { group: 'Site', label: 'Our Story', url: '/story', type: 'route' },
    { group: 'Site', label: 'Contact', url: '/contact', type: 'route' },

    // Live ops — deep links into the real-time status boards
    { group: 'Live ops', label: 'Orders · Pending', url: '/admin/orders?status=pending', type: 'live' },
    { group: 'Live ops', label: 'Orders · Preparing', url: '/admin/orders?status=preparing', type: 'live' },
    { group: 'Live ops', label: 'Orders · Ready', url: '/admin/orders?status=ready', type: 'live' },
    { group: 'Live ops', label: 'Orders · All (live)', url: '/admin/orders', type: 'live' },
    { group: 'Live ops', label: 'QR codes · status & scans', url: '/admin/qr-codes', type: 'live' },
    { group: 'Live ops', label: 'Tables · floor plan', url: '/admin/tables/floor-plan', type: 'live' },

    // Admin console
    { group: 'Admin', label: 'Admin · Login', url: '/admin/login', type: 'admin' },
    { group: 'Admin', label: 'Admin · Dashboard', url: '/admin', type: 'admin' },
    { group: 'Admin', label: 'Admin · Menu', url: '/admin/menu', type: 'admin' },
    { group: 'Admin', label: 'Admin · Categories', url: '/admin/categories', type: 'admin' },
    { group: 'Admin', label: 'Admin · Orders', url: '/admin/orders', type: 'admin' },
    { group: 'Admin', label: 'Admin · Reservations', url: '/admin/reservations', type: 'admin' },
    { group: 'Admin', label: 'Admin · Tables', url: '/admin/tables', type: 'admin' },
    { group: 'Admin', label: 'Admin · Floor Plan', url: '/admin/tables/floor-plan', type: 'admin' },
    { group: 'Admin', label: 'Admin · QR Codes', url: '/admin/qr-codes', type: 'admin' },
    { group: 'Admin', label: 'Admin · Media', url: '/admin/media', type: 'admin' },
    { group: 'Admin', label: 'Admin · Gallery', url: '/admin/gallery', type: 'admin' },
  ];

  let open = $state(false);
  let search = $state('');
  let selected = $state(0);
  let inputEl: HTMLInputElement | null = $state(null);

  let filtered = $derived(
    search
      ? resources.filter(
          (r) =>
            r.label.toLowerCase().includes(search.toLowerCase()) ||
            r.url.toLowerCase().includes(search.toLowerCase()) ||
            r.group.toLowerCase().includes(search.toLowerCase())
        )
      : resources
  );

  function handleKeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open = !open;
      if (open) {
        search = '';
        selected = 0;
      }
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      open = false;
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      selected = Math.min(selected + 1, filtered.length - 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selected = Math.max(selected - 1, 0);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      navigate(filtered[selected]);
    }
  }

  function navigate(resource: Resource | undefined) {
    if (!resource) return;
    open = false;
    if (resource.url.startsWith('/')) {
      goto(resource.url);
    } else {
      window.open(resource.url, '_blank', 'noopener');
    }
  }

  onMount(() => {
    if (!DEV) return;
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  });

  // Keep selection in range as the list filters; focus the input on open.
  $effect(() => {
    if (selected > filtered.length - 1) selected = 0;
  });
  $effect(() => {
    if (open && inputEl) inputEl.focus();
  });
</script>

{#if DEV && open}
  <div
    class="fixed inset-0 z-50 flex items-start justify-center pt-[16vh] bg-ink-black/20 backdrop-blur-sm"
    in:fade={{ duration: 150, easing: (t) => t }}
    out:fade={{ duration: 100, easing: (t) => t }}
  >
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="absolute inset-0" onclick={() => (open = false)}></div>

    <div
      class="relative w-full max-w-lg bg-tiger-orange/95 border-2 border-fulala-red rounded-xl shadow-[8px_8px_0px_0px_rgba(200,24,24,1)] overflow-hidden flex flex-col"
      role="dialog"
      aria-modal="true"
    >
      <div class="border-b-2 border-fulala-red/20 flex items-center">
        <input
          bind:this={inputEl}
          type="text"
          bind:value={search}
          placeholder="Jump to anything in the suite… (site, menu, convex, admin)"
          class="flex-1 bg-transparent px-6 py-4 outline-none text-ink-black placeholder-ink-black/40 font-display text-lg"
          spellcheck="false"
          autocomplete="off"
        />
        <span class="mr-5 text-[10px] tracking-widest uppercase font-bold text-fulala-red border border-fulala-red/40 rounded-full px-2 py-0.5">dev</span>
      </div>

      <div class="max-h-[52vh] overflow-y-auto p-2">
        {#if filtered.length === 0}
          <div class="px-4 py-8 text-center text-ink-black/50 font-medium">No resources found</div>
        {:else}
          {#each filtered as resource, i (resource.group + resource.url)}
            {#if i === 0 || resource.group !== filtered[i - 1].group}
              <div class="px-4 pt-3 pb-1 text-[11px] uppercase tracking-widest font-bold text-ink-black/40">
                {resource.group}
              </div>
            {/if}
            <!-- svelte-ignore a11y_mouse_events_have_key_events -->
            <button
              onclick={() => navigate(resource)}
              onmouseover={() => (selected = i)}
              class="w-full text-left px-4 py-2.5 rounded-lg transition-colors flex items-center justify-between group {i ===
              selected
                ? 'bg-fulala-red/10'
                : ''}"
            >
              <div>
                <div class="text-ink-black font-medium">{resource.label}</div>
                <div class="text-ink-black/50 text-xs font-mono mt-0.5">{resource.url}</div>
              </div>
              <div class="text-xs px-2 py-1 bg-ink-black/5 rounded font-mono text-ink-black/60">
                {resource.type}
              </div>
            </button>
          {/each}
        {/if}
      </div>

      <div class="px-4 py-2 border-t-2 border-fulala-red/20 text-xs text-ink-black/40 flex justify-between">
        <span>
          <kbd class="font-mono bg-ink-black/5 px-1 rounded">↑↓</kbd> move
          <kbd class="font-mono bg-ink-black/5 px-1 rounded ml-2">↵</kbd> open
          <kbd class="font-mono bg-ink-black/5 px-1 rounded ml-2">esc</kbd> close
        </span>
        <span>Internal Dev Tools</span>
      </div>
    </div>
  </div>
{/if}
