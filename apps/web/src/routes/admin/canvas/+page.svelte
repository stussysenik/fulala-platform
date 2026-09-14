<script lang="ts">
  import { browser } from '$app/environment';
  import { useQuery, useConvexClient } from 'convex-svelte';
  import { api } from '$convex/_generated/api';

  const client = useConvexClient();
  const channelsQ = browser ? useQuery(api.displayChannels.getChannels) : null;
  const docsQ = browser ? useQuery(api.canvasDocs.getAllDocs) : null;

  let channels = $derived((channelsQ?.data ?? {}) as any);
  let docs = $derived((docsQ?.data ?? { published: {}, drafts: {} }) as any);
  const KNOWN_SCREENS = ['tv-noodles', 'tv-dumplings', 'tv-info'];
  let screens = $derived(Array.from(new Set([...KNOWN_SCREENS, ...Object.keys(channels)])).sort());
  let docName = $derived((id: string) => docs.drafts[id]?.name ?? docs.published[id]?.name ?? id);

  let selectedScreen = $state<string | null>(null);
  let channel = $derived(selectedScreen ? channels[selectedScreen] : undefined);

  async function setLive(screen: string, docId: string | null) {
    await client.mutation(api.displayChannels.setLiveDoc, { screenSlug: screen, docId });
  }

  async function addDesign(screen: string) {
    const name = browser ? window.prompt('Design name', `${screen} design`) : null;
    if (name === null) return;
    const id = `${screen}-design-${Date.now()}`;
    await client.mutation(api.canvasDocs.saveDraft, { docId: id, doc: { id, name, nodes: [], formatId: 'portrait-tv' } });
    await client.mutation(api.displayChannels.addDesignToScreen, { screenSlug: screen, docId: id });
  }

  async function createScreen() {
    const slug = browser ? window.prompt('Screen slug (e.g. tv-specials)') : null;
    if (!slug) return;
    await client.mutation(api.displayChannels.createScreen, { screenSlug: slug });
    selectedScreen = slug;
  }
</script>

<svelte:head><title>Canvas — FULALA Admin</title></svelte:head>

<div class="max-w-5xl">
  <header class="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-2xl font-bold text-neutral-900">Canvas</h1>
      <p class="text-sm text-neutral-500 mt-1">Stage TV designs per screen, publish live.</p>
    </div>
    <button class="btn-sm bg-fulala-red text-white" on:click={createScreen}>+ New screen</button>
  </header>

  <div class="grid grid-cols-[200px_1fr] gap-5">
    <aside class="flex flex-col gap-1">
      {#each screens as s}
        <button
          class="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left text-sm transition-colors"
          class:border-fulala-red={selectedScreen === s}
          class:bg-red-50={selectedScreen === s}
          class:border-neutral-200={selectedScreen !== s}
          on:click={() => selectedScreen = s}
        >
          <span class="font-medium text-neutral-800">{s}</span>
          {#if channels[s]?.liveDocId}
            <span class="h-2 w-2 rounded-full bg-green-500" title="Live"></span>
          {/if}
        </button>
      {/each}
    </aside>

    <section>
      {#if !selectedScreen}
        <p class="text-neutral-400 mt-2">Pick a screen.</p>
      {:else}
        {@const s = selectedScreen}
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-lg font-semibold text-neutral-800">{s}</h2>
          <button class="btn-sm bg-fulala-red text-white" on:click={() => addDesign(s)}>+ New design</button>
        </div>

        {#if !channel || channel.designIds.length === 0}
          <div class="rounded-xl border border-dashed border-neutral-300 p-10 text-center">
            <p class="text-neutral-500 mb-3">No designs yet.</p>
            <button class="btn-sm bg-fulala-red text-white" on:click={() => addDesign(s)}>Create first</button>
          </div>
        {:else}
          <div class="flex flex-col gap-2">
            {#each channel.designIds as id}
              {@const isLive = channel.liveDocId === id}
              <div class="flex items-center justify-between px-4 py-3 rounded-xl border bg-white"
                class:border-green-500={isLive}
                class:border-neutral-200={!isLive}>
                <div>
                  <p class="font-medium text-neutral-900">{docName(id)}</p>
                  <p class="text-xs text-neutral-400 font-mono">{id}{#if !docs.published[id]} · unpublished{/if}</p>
                </div>
                <div class="flex gap-2">
                  {#if isLive}
                    <button class="btn-sm bg-green-50 text-green-700 border-green-200" on:click={() => setLive(s, null)}>● Live</button>
                  {:else}
                    <button class="btn-ghost-sm" on:click={() => setLive(s, id)}>Set live</button>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
        {/if}
      {/if}
    </section>
  </div>
</div>

<style>
  .btn-sm { padding: 0.4rem 0.8rem; font-size: 0.8125rem; border-radius: 0.5rem; cursor: pointer; border: 1px solid transparent; }
  .btn-ghost-sm { padding: 0.35rem 0.7rem; font-size: 0.8125rem; border: 1px solid #e5e5e5; border-radius: 0.375rem; background: #fff; cursor: pointer; }
</style>
