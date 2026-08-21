<script lang="ts">
  import { page } from '$app/stores';

  interface NavItem {
    label: string;
    href: string;
    icon: string;
  }

  interface NavGroup {
    title: string;
    items: NavItem[];
  }

  interface Props {
    collapsed?: boolean;
    onToggle?: () => void;
  }

  let { collapsed = false, onToggle }: Props = $props();

  // Full platform surface — grouped by job-to-be-done. Every backend capability
  // is reachable from here via the shared Convex api ($convex → ../web-menu/convex).
  const navGroups: NavGroup[] = [
    {
      title: 'Overview',
      items: [
        { label: 'Dashboard', href: '/admin', icon: 'dashboard' },
      ],
    },
    {
      title: 'Menu & Design',
      items: [
        { label: 'Menu Items', href: '/admin/menu', icon: 'menu' },
        { label: 'QR Codes', href: '/admin/qr-codes', icon: 'qr' },
        { label: 'Canvas', href: '/admin/canvas', icon: 'canvas' },
        { label: 'Print Menu', href: '/admin/print', icon: 'print' },
      ],
    },
    {
      title: 'Operations',
      items: [
        { label: 'Order Board', href: '/admin/board', icon: 'board' },
        { label: 'Reservations', href: '/admin/reservations', icon: 'reservations' },
        { label: 'Revenue', href: '/admin/revenue', icon: 'revenue' },
        { label: 'Monthly Costs', href: '/admin/costs', icon: 'costs' },
        { label: 'Shopping', href: '/admin/shopping', icon: 'shopping' },
        { label: 'Quests', href: '/admin/quests', icon: 'quests' },
      ],
    },
    {
      title: 'Team & Guests',
      items: [
        { label: 'Staff & Schedule', href: '/admin/staff', icon: 'staff' },
        { label: 'Membership', href: '/admin/membership', icon: 'membership' },
      ],
    },
    {
      title: 'Content',
      items: [
        { label: 'Gallery', href: '/admin/gallery', icon: 'gallery' },
        { label: 'Media', href: '/admin/media', icon: 'media' },
      ],
    },
  ];

  const icons: Record<string, string> = {
    dashboard: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    menu: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
    qr: 'M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z',
    canvas: 'M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z',
    print: 'M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z',
    board: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
    reservations: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
    revenue: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    costs: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z',
    shopping: 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z',
    quests: 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z',
    staff: 'M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6 0a4 4 0 10-4-4 4 4 0 004 4z',
    membership: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V4m0 16v-2m-8-4h2m12 0h2',
    gallery: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
    media: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10',
  };

  function isActive(href: string): boolean {
    const currentPath = $page.url.pathname;
    if (href === '/admin') {
      return currentPath === '/admin';
    }
    return currentPath.startsWith(href);
  }
</script>

<aside
  class="fixed left-0 top-0 z-40 h-screen bg-white border-r border-neutral-100 transition-all duration-300 {collapsed
    ? 'w-16'
    : 'w-60'}"
>
  <!-- Logo -->
  <div class="flex h-14 items-center justify-between border-b border-neutral-100 px-4">
    {#if !collapsed}
      <a href="/admin" class="flex items-center gap-2">
        <span class="text-xl">🥟</span>
        <span class="font-body text-base font-semibold tracking-tight text-black">FULALA</span>
      </a>
    {:else}
      <a href="/admin" class="mx-auto">
        <span class="text-xl">🥟</span>
      </a>
    {/if}
  </div>

  <!-- Navigation -->
  <nav class="h-[calc(100vh-3.5rem)] overflow-y-auto px-3 py-4">
    {#each navGroups as group}
      {#if !collapsed}
        <p class="mb-1.5 px-2 text-[0.6875rem] font-medium uppercase tracking-widest text-neutral-300">
          {group.title}
        </p>
      {/if}
      <ul class="mb-3 space-y-0.5">
        {#each group.items as item}
          {@const active = isActive(item.href)}
          <li>
            <a
              href={item.href}
              class="flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-medium transition-colors {active
                ? 'bg-fulala-red text-white'
                : 'text-neutral-500 hover:bg-neutral-100 hover:text-black'}"
              title={collapsed ? item.label : undefined}
            >
              <svg
                class="h-5 w-5 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="1.5"
                  d={icons[item.icon]}
                />
              </svg>
              {#if !collapsed}
                <span>{item.label}</span>
              {/if}
            </a>
          </li>
        {/each}
      </ul>
    {/each}
  </nav>

  <!-- Collapse Toggle -->
  <button
    class="absolute -right-3 top-20 flex h-6 w-6 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 hover:text-neutral-700 shadow-sm"
    onclick={onToggle}
    aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
  >
    <svg class="h-4 w-4 transition-transform {collapsed ? 'rotate-180' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
    </svg>
  </button>
</aside>
