<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';

  let open = $state(false);
  let search = $state('');
  
  const resources = [
    { label: 'Web Site (fulala.cz)', url: 'http://localhost:5181', type: 'app' },
    { label: 'Web Menu (menu.fulala.cz)', url: 'http://localhost:5180', type: 'app' },
    { label: 'Convex Dashboard (Site)', url: 'http://127.0.0.1:3210', type: 'backend' },
    { label: 'Storybook (Menu)', url: 'http://localhost:6006', type: 'tool' },
    { label: 'Admin (Site)', url: '/admin', type: 'route' },
  ];

  let filteredResources = $derived(
    search 
      ? resources.filter(r => r.label.toLowerCase().includes(search.toLowerCase()) || r.url.toLowerCase().includes(search.toLowerCase()))
      : resources
  );

  function handleKeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      open = !open;
    }
    if (e.key === 'Escape' && open) {
      open = false;
    }
  }

  onMount(() => {
    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  });
  
  function navigate(url: string) {
    open = false;
    window.open(url, url.startsWith('/') ? '_self' : '_blank');
  }
</script>

{#if open}
  <div class="fixed inset-0 z-50 flex items-start justify-center pt-[20vh] bg-ink-black/20 backdrop-blur-sm" in:fade={{ duration: 150, easing: (t) => t }} out:fade={{ duration: 100, easing: (t) => t }}>
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="absolute inset-0" onclick={() => open = false}></div>
    
    <div 
      class="relative w-full max-w-lg bg-tiger-orange/95 border-2 border-fulala-red rounded-xl shadow-[8px_8px_0px_0px_rgba(200,24,24,1)] overflow-hidden flex flex-col"
      role="dialog"
      aria-modal="true"
    >
      <div class="border-b-2 border-fulala-red/20">
        <input 
          type="text" 
          bind:value={search}
          placeholder="Jump to resource... (e.g. site, menu, convex)"
          class="w-full bg-transparent px-6 py-4 outline-none text-ink-black placeholder-ink-black/40 font-display text-lg"
          autofocus
        />
      </div>
      
      <div class="max-h-[50vh] overflow-y-auto p-2">
        {#if filteredResources.length === 0}
          <div class="px-4 py-8 text-center text-ink-black/50 font-medium">
            No resources found
          </div>
        {:else}
          {#each filteredResources as resource}
            <button 
              onclick={() => navigate(resource.url)}
              class="w-full text-left px-4 py-3 rounded-lg hover:bg-fulala-red/10 focus:bg-fulala-red/10 focus:outline-none transition-colors flex items-center justify-between group"
            >
              <div>
                <div class="text-ink-black font-medium">{resource.label}</div>
                <div class="text-ink-black/50 text-xs font-mono mt-0.5">{resource.url}</div>
              </div>
              <div class="text-xs px-2 py-1 bg-ink-black/5 rounded font-mono text-ink-black/60 opacity-0 group-hover:opacity-100 transition-opacity">
                {resource.type}
              </div>
            </button>
          {/each}
        {/if}
      </div>
      
      <div class="px-4 py-2 border-t-2 border-fulala-red/20 text-xs text-ink-black/40 flex justify-between">
        <span><kbd class="font-mono bg-ink-black/5 px-1 rounded">esc</kbd> to close</span>
        <span>Internal Dev Tools</span>
      </div>
    </div>
  </div>
{/if}
