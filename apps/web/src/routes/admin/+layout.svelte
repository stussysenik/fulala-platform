<script lang="ts">
  import { page } from '$app/stores';
  import { AdminSidebar } from '$lib/components/admin';
  import { sidebarCollapsedAtom } from '$lib/admin/atoms';
  import { useAtom } from 'jotai-svelte';
  import type { LayoutData } from './$types';

  let { data, children }: { data: LayoutData; children: any } = $props();

  const isLoginPage = $derived($page.url.pathname === '/admin/login');

  // jotai-svelte useAtom returns { subscribe (store) + update (setter) }.
  // $sidebarCollapsed auto-subscribes to the store value.
  const sidebar = useAtom(sidebarCollapsedAtom);
  let sidebarCollapsed = $state(false);

  $effect(() => {
    const unsub = sidebar.subscribe((v) => (sidebarCollapsed = v));
    return unsub;
  });

  const toggleSidebar = () => sidebar.update(!sidebarCollapsed);
</script>

{#if isLoginPage}
  {@render children()}
{:else}
  <div class="min-h-screen bg-gray-50">
    <AdminSidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />

    <!-- Main content -->
    <main class="transition-all duration-300 {sidebarCollapsed ? 'ml-16' : 'ml-64'}">
      <div class="p-6">
        {@render children()}
      </div>
    </main>
  </div>
{/if}
