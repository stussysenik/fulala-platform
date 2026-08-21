<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/stores';
  import { enhance } from '$app/forms';
  import { AdminSidebar } from '$lib/components/admin';
  import type { LayoutData } from './$types';

  interface Props {
    data: LayoutData;
    children: Snippet;
  }

  let { data, children }: Props = $props();

  let sidebarCollapsed = $state(false);

  const isLoginPage = $derived($page.url.pathname === '/admin/login');
  const user = $derived(data.user);
</script>

{#if isLoginPage}
  {@render children()}
{:else}
  <div class="min-h-screen bg-neutral-50">
    <AdminSidebar
      collapsed={sidebarCollapsed}
      onToggle={() => (sidebarCollapsed = !sidebarCollapsed)}
    />

    <!-- Main content -->
    <main
      class="transition-all duration-300 {sidebarCollapsed ? 'ml-16' : 'ml-60'}"
    >
      <!-- Top bar: minimal — back to site, who you are, out. -->
      <header class="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-neutral-100 bg-white px-6">
        <a
          href="/"
          class="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-black transition-colors"
        >
          <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
          Back to site
        </a>

        <div class="flex items-center gap-3">
          <div class="h-7 w-7 rounded-full bg-neutral-100 flex items-center justify-center">
            <span class="text-xs font-semibold text-neutral-600">
              {user?.name?.[0]?.toUpperCase() || 'A'}
            </span>
          </div>
          <div class="hidden sm:block">
            <p class="text-sm font-medium text-black leading-tight">{user?.name || 'Admin'}</p>
            <p class="text-[0.6875rem] text-neutral-400 capitalize leading-tight">{user?.role || 'User'}</p>
          </div>

          <form action="/admin/login?/logout" method="POST" use:enhance>
            <button type="submit" class="rounded-md p-1.5 text-neutral-300 hover:bg-neutral-100 hover:text-neutral-700 transition-colors" title="Log out">
              <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </form>
        </div>
      </header>

      <!-- Page content -->
      <div class="p-6">
        {@render children()}
      </div>
    </main>
  </div>
{/if}
