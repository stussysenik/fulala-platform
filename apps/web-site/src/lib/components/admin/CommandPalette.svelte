<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { goto } from '$app/navigation';
  import { fade, fly } from 'svelte/transition';

  interface PaletteItem {
    id: string;
    title: string;
    icon?: string;
    subtitle?: string;
    action: () => void;
  }

  let isOpen = $state(false);
  let searchQuery = $state('');
  let searchInput: HTMLInputElement;

  // Define static routes
  const adminRoutes = [
    { id: 'dashboard', title: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', href: '/admin' },
    { id: 'menu', title: 'Menu Items', icon: 'M4 6h16M4 12h16M4 18h7', href: '/admin/menu' },
    { id: 'categories', title: 'Categories', icon: 'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A2 2 0 013 12V7a4 4 0 014-4z', href: '/admin/categories' },
    { id: 'gallery', title: 'Gallery', icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z', href: '/admin/gallery' },
    { id: 'orders', title: 'Orders', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01', href: '/admin/orders' },
    { id: 'tables', title: 'Tables', icon: 'M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z', href: '/admin/tables' },
  ];

  // Define services/slugs
  const services = [
    { id: 'tv-dumplings', title: 'TV Display: Dumplings', subtitle: '/tv-dumplings', href: 'http://localhost:5173/tv-dumplings' },
    { id: 'tv-noodles', title: 'TV Display: Noodles', subtitle: '/tv-noodles', href: 'http://localhost:5173/tv-noodles' },
    { id: 'tv-info', title: 'TV Display: Info', subtitle: '/tv-info', href: 'http://localhost:5173/tv-info' },
    { id: 'composer-dumplings', title: 'Composer: Dumplings', subtitle: 'Edit /tv-dumplings layout', href: 'http://localhost:5173/admin/composer/tv-dumplings' },
    { id: 'composer-noodles', title: 'Composer: Noodles', subtitle: 'Edit /tv-noodles layout', href: 'http://localhost:5173/admin/composer/tv-noodles' },
    { id: 'composer-info', title: 'Composer: Info', subtitle: 'Edit /tv-info layout', href: 'http://localhost:5173/admin/composer/tv-info' },
  ];

  let items = $derived(() => {
    let result: PaletteItem[] = [];

    // Add routes
    adminRoutes.forEach(route => {
      result.push({
        id: route.id,
        title: route.title,
        icon: route.icon,
        subtitle: 'Navigation',
        action: () => {
          goto(route.href);
          closePalette();
        }
      });
    });

    // Add services
    services.forEach(service => {
      result.push({
        id: service.id,
        title: service.title,
        subtitle: service.subtitle,
        action: () => {
          // Open services in new tab since they might be in the web-menu app
          window.open(service.href, '_blank');
          closePalette();
        }
      });
    });

    // Filter by search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(item => 
        item.title.toLowerCase().includes(q) || 
        (item.subtitle && item.subtitle.toLowerCase().includes(q))
      );
    }

    return result;
  });

  let currentItems = $derived(items());

  let selectedIndex = $state(0);

  function handleKeydown(e: KeyboardEvent) {
    // Open on Cmd+K or Ctrl+K
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      isOpen = !isOpen;
      if (isOpen) {
        searchQuery = '';
        selectedIndex = 0;
        setTimeout(() => searchInput?.focus(), 10);
      }
    }

    if (!isOpen) return;

    if (e.key === 'Escape') {
      closePalette();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const currentItems = items();
      selectedIndex = (selectedIndex + 1) % currentItems.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const currentItems = items();
      selectedIndex = (selectedIndex - 1 + currentItems.length) % currentItems.length;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const currentItems = items();
      if (currentItems[selectedIndex]) {
        currentItems[selectedIndex].action();
      }
    }
  }

  function closePalette() {
    isOpen = false;
  }

  onMount(() => {
    window.addEventListener('keydown', handleKeydown);
  });

  onDestroy(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleKeydown);
    }
  });

  $effect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  });
</script>

{#if isOpen}
  <div 
    class="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 sm:px-6"
    transition:fade={{ duration: 150 }}
  >
    <!-- Backdrop -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div 
      class="fixed inset-0 bg-neutral-900/40 backdrop-blur-sm"
      onclick={closePalette}
    ></div>

    <!-- Palette -->
    <div 
      class="relative w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-black/5"
      transition:fly={{ y: 10, duration: 150 }}
    >
      <div class="flex items-center border-b border-neutral-200 px-4">
        <svg class="h-5 w-5 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          bind:this={searchInput}
          bind:value={searchQuery}
          oninput={() => selectedIndex = 0}
          type="text"
          class="h-14 w-full border-0 bg-transparent pl-4 pr-4 text-neutral-900 placeholder-neutral-400 focus:ring-0 sm:text-sm"
          placeholder="Search pages, services, slugs..."
          autocomplete="off"
          spellcheck="false"
        />
        <div class="flex items-center gap-1 text-xs text-neutral-400">
          <kbd class="rounded border border-neutral-200 bg-neutral-50 px-2 py-1 font-sans">esc</kbd>
        </div>
      </div>

      <div class="max-h-[60vh] overflow-y-auto py-2">
        {#if currentItems.length === 0}
          <div class="px-6 py-14 text-center text-sm sm:px-14">
            <p class="font-medium text-neutral-900">No results found</p>
            <p class="text-neutral-500">We couldn't find anything matching your search.</p>
          </div>
        {:else}
          <ul class="text-sm text-neutral-700">
            {#each currentItems as item, i (item.id)}
              <li>
                <button
                  type="button"
                  class="flex w-full cursor-default select-none items-center gap-3 px-4 py-3 text-left transition-colors
                         {i === selectedIndex ? 'bg-neutral-100 text-neutral-900' : 'hover:bg-neutral-50'}"
                  onclick={() => item.action()}
                  onmousemove={() => selectedIndex = i}
                >
                  {#if item.icon}
                    <svg class="h-5 w-5 flex-shrink-0 text-neutral-400 {i === selectedIndex ? 'text-fulala-red' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d={item.icon} />
                    </svg>
                  {:else}
                    <div class="h-5 w-5 flex-shrink-0 rounded bg-neutral-100 flex items-center justify-center">
                      <span class="text-xs text-neutral-500">#</span>
                    </div>
                  {/if}
                  <div class="flex flex-col">
                    <span class="font-medium">{item.title}</span>
                    {#if item.subtitle}
                      <span class="text-xs text-neutral-500">{item.subtitle}</span>
                    {/if}
                  </div>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
      
      <div class="flex items-center border-t border-neutral-100 bg-neutral-50 px-4 py-3 text-xs text-neutral-500">
        <span class="flex items-center gap-2">
          <span>Navigate with</span>
          <div class="flex gap-1">
            <kbd class="rounded border border-neutral-200 bg-white px-1.5 py-0.5 font-sans">↑</kbd>
            <kbd class="rounded border border-neutral-200 bg-white px-1.5 py-0.5 font-sans">↓</kbd>
          </div>
          <span class="ml-2">and</span>
          <kbd class="rounded border border-neutral-200 bg-white px-2 py-0.5 font-sans">enter</kbd>
        </span>
      </div>
    </div>
  </div>
{/if}