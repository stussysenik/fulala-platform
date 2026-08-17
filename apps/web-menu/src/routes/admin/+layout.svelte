<script lang="ts">
  import { page } from "$app/stores";
  import { goto } from "$app/navigation";
  import { browser } from "$app/environment";
  import { env as publicEnv } from "$env/dynamic/public";
  import { adminSession, type Role } from "$lib/auth/session";
  import { t, toggleLang } from "$lib/i18n/store";
  import LanguageToggle from "$lib/components/LanguageToggle.svelte";
  import CommandPalette from "$lib/components/admin/CommandPalette.svelte";
  import CommandBar from "$lib/components/admin/CommandBar.svelte";
  import { startPresence } from "$lib/presence";
  import type { Command } from "$lib/stores/commandPalette";

  // Track admin presence on every admin page for the "who's browsing" feed.
  if (browser && $adminSession) {
    startPresence({ kind: "admin", path: $page.url.pathname });
  }

  const ALL: Role[] = ["owner", "manager", "waiter", "kitchen"];
  const STAFF_ORDER: Role[] = ["owner", "manager", "waiter"];
  const MANAGER: Role[] = ["owner", "manager"];

  // Utilitarian IA: grouped by job-to-be-done. Each item lists the roles allowed
  // to see it — server-side requireRole is the real gate, this just avoids showing
  // a waiter/kitchen user links that would 403. Reactive on $t so labels follow
  // the active language.
  $: navGroups = [
    {
      label: $t.adminNavManage,
      items: [
        { href: "/admin", label: $t.adminNavDashboard, icon: "home", roles: ALL },
        { href: "/admin/board", label: $t.adminNavOrderBoard, icon: "grid", roles: ALL },
        { href: "/admin/calendar", label: $t.adminNavCalendar, icon: "calendar", roles: MANAGER },
        { href: "/admin/staff", label: $t.adminNavStaff, icon: "users", roles: ["owner"] },
        { href: "/admin/menu", label: $t.adminNavMenuItems, icon: "grid", roles: MANAGER },
        { href: "/admin/seating", label: $t.adminNavSeating, icon: "grid", roles: MANAGER },
        { href: "/admin/history", label: $t.adminNavOrderHistory, icon: "chart", roles: MANAGER },
        { href: "/admin/order-entry", label: $t.adminNavNewOrder, icon: "grid", roles: STAFF_ORDER },
        { href: "/admin/displays", label: $t.adminNavDisplays, icon: "tv", roles: MANAGER },
      ],
    },
    {
      label: $t.adminNavConfigure,
      items: [
        { href: "/admin/canvas", label: $t.adminNavCanvas, icon: "layout", roles: MANAGER },
        { href: "/admin/gallery", label: $t.adminNavGallery, icon: "star", roles: MANAGER },
        { href: "/admin/layout", label: $t.adminNavLayout, icon: "layout", roles: MANAGER },
        { href: "/admin/theme", label: $t.adminNavTheme, icon: "palette", roles: MANAGER },
        { href: "/admin/schedule", label: $t.adminNavSchedule, icon: "calendar", roles: MANAGER },
        { href: "/admin/events", label: $t.adminNavEvents, icon: "star", roles: MANAGER },
      ],
    },
    {
      label: $t.adminNavTools,
      items: [
        { href: "/admin/preview", label: $t.adminNavLivePreview, icon: "monitor", roles: MANAGER },
        { href: "/admin/states", label: $t.adminNavStates, icon: "chart", roles: MANAGER },
        { href: "/admin/print", label: $t.adminNavPrintMenu, icon: "print", roles: MANAGER },
        { href: "/admin/analytics", label: $t.adminNavAnalytics, icon: "chart", roles: MANAGER },
      ],
    },
  ] satisfies { label: string; items: { href: string; label: string; icon: string; roles: Role[] }[] }[];

  $: currentPath = $page.url.pathname;
  // Login/logout render bare (no admin chrome) and are exempt from the guard.
  $: isAuthPage = currentPath === "/admin/login" || currentPath === "/admin/logout";
  $: role = $adminSession?.user.role;

  // Client route guard (UX layer). Unauthenticated → login; kitchen is board-only.
  $: if (browser && !isAuthPage) {
    if (!$adminSession) {
      goto("/admin/login");
    } else if (role === "kitchen" && currentPath !== "/admin/board") {
      goto("/admin/board");
    }
  }

  // Only the groups/items this role may use.
  $: visibleGroups = role
    ? navGroups
        .map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role as Role)) }))
        .filter((g) => g.items.length > 0)
    : [];

  // Flat list of every nav target this role can reach — the source for both the
  // current-section label and the palette's "Go to" commands.
  $: navItems = visibleGroups.flatMap((g) => g.items);

  // Which section is the user in? Exact match first, else the longest href the
  // path sits under (so /admin/displays/compose/x still reads "Displays").
  $: currentSection =
    navItems.find((i) => i.href === currentPath)?.label ??
    navItems
      .filter((i) => i.href !== "/admin" && currentPath.startsWith(`${i.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.label ??
    navItems.find((i) => i.href === "/admin")?.label ??
    "";

  // Command palette (cmd+K): every reachable page as a "Go to", plus chrome
  // actions. Pure data — CommandPalette just searches and runs these.
  $: commands = [
    ...navItems.map((i) => ({
      id: `go:${i.href}`,
      label: i.label,
      group: $t.cmdkGroupGoTo,
      keywords: i.href,
      run: () => goto(i.href),
    })),
    { id: "act:lang", label: $t.cmdkActionToggleLang, group: $t.cmdkGroupActions, run: () => toggleLang() },
    { id: "act:menu", label: $t.cmdkActionBackToMenu, group: $t.cmdkGroupActions, run: () => goto("/") },
    { id: "act:logout", label: $t.cmdkActionLogout, group: $t.cmdkGroupActions, run: () => goto("/admin/logout") },
  ] satisfies Command[];

  // Environment safety banner: derived deterministically from the Convex URL
  // the client writes to. Amber = dev sandbox, red = production.
  const convexUrl: string =
    import.meta.env.VITE_CONVEX_URL || publicEnv.PUBLIC_CONVEX_URL || "";
  // Sandbox = local dev backend or the named dev cloud deployment. Anything
  // else is treated as PRODUCTION (red) so the warning never under-fires.
  const isSandbox =
    /127\.0\.0\.1|localhost|local-/.test(convexUrl) ||
    convexUrl.includes("focused-giraffe-228");
</script>

{#if isAuthPage}
  <slot />
{:else}
<div class="admin-layout">
  <aside class="sidebar">
    <div class="sidebar-header">
      <a href="/" class="logo">Fulala</a>
      <span class="admin-badge">{$t.adminBadge}</span>
    </div>

    {#if $adminSession}
      <div class="user-chip" title={$adminSession.user.email}>
        <span class="user-name">{$adminSession.user.name}</span>
        <span class="user-role">{$adminSession.user.role}</span>
      </div>
    {/if}

    <div
      class="env-banner"
      class:env-sandbox={isSandbox}
      class:env-production={!isSandbox}
      title={convexUrl}
    >
      {isSandbox ? "SANDBOX" : "PRODUCTION"}
    </div>

    <nav class="nav">
      {#each visibleGroups as group}
        <div class="nav-group">
          <span class="nav-group-label">{group.label}</span>
          {#each group.items as item}
        <a
          href={item.href}
          class="nav-item"
          class:active={currentPath === item.href}
        >
          <span class="nav-icon" data-icon={item.icon}>
            {#if item.icon === "home"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            {:else if item.icon === "grid"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
              </svg>
            {:else if item.icon === "palette"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="13.5" cy="6.5" r="2.5" />
                <circle cx="6.5" cy="13.5" r="2.5" />
                <circle cx="17.5" cy="17.5" r="2.5" />
                <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 011.668-1.668h1.996c3.051 0 5.563-2.485 5.563-5.537C22 6.408 17.5 2 12 2z" />
              </svg>
            {:else if item.icon === "chart"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
            {:else if item.icon === "calendar"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            {:else if item.icon === "monitor"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
            {:else if item.icon === "star"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
            {:else if item.icon === "print"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
            {:else if item.icon === "tv"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="7" width="20" height="13" rx="2" ry="2" />
                <polyline points="17 2 12 7 7 2" />
              </svg>
            {:else if item.icon === "layout"}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                <line x1="3" y1="9" x2="21" y2="9" />
                <line x1="9" y1="21" x2="9" y2="9" />
              </svg>
            {/if}
          </span>
          <span class="nav-label">{item.label}</span>
        </a>
          {/each}
        </div>
      {/each}
    </nav>

    <div class="sidebar-footer">
      <div class="footer-lang">
        <LanguageToggle />
      </div>
      <a href="/" class="back-link">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
        {$t.adminBackToMenu}
      </a>
      <a href="/admin/logout" class="back-link" data-sveltekit-preload-data="off">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        {$t.adminLogout}
      </a>
    </div>
  </aside>

  <main class="main-content">
    <slot />
  </main>

  <CommandBar sectionLabel={currentSection} />
  <CommandPalette {commands} />
</div>
{/if}

<style>
  .user-chip {
    margin: var(--space-2) var(--space-3) 0;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    background: rgba(0, 0, 0, 0.04);
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .user-name {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--color-text, var(--text));
  }

  .user-role {
    font-size: 0.6875rem;
    font-weight: 600;
    color: var(--color-text-muted, var(--text-muted));
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  .admin-layout {
    display: flex;
    min-height: 100vh;
    background: var(--color-bg, var(--bg));
  }

  .sidebar {
    width: 240px;
    background: var(--color-surface, var(--surface));
    border-right: 1px solid var(--color-border, var(--border));
    display: flex;
    flex-direction: column;
    position: sticky;
    top: 0;
    height: 100vh;
  }

  .sidebar-header {
    padding: var(--space-4);
    border-bottom: 1px solid var(--color-border, var(--border));
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .logo {
    font-size: var(--text-xl);
    font-weight: 700;
    color: var(--color-text, var(--text));
    text-decoration: none;
  }

  .admin-badge {
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--color-accent, var(--accent));
    background: rgba(37, 99, 235, 0.1);
    padding: 2px 6px;
    border-radius: var(--radius-sm);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .env-banner {
    margin: var(--space-2) var(--space-3) 0;
    padding: 4px 10px;
    border-radius: var(--radius-sm);
    font-size: var(--text-xs);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-align: center;
    cursor: help;
  }

  .env-sandbox {
    background: rgba(245, 158, 11, 0.15);
    color: #b45309;
    border: 1px solid rgba(245, 158, 11, 0.4);
  }

  .env-production {
    background: rgba(220, 38, 38, 0.12);
    color: #b91c1c;
    border: 1px solid rgba(220, 38, 38, 0.4);
  }

  .nav {
    flex: 1;
    padding: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .nav-group {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .nav-group-label {
    font-size: 0.6875rem;
    font-weight: 600;
    color: var(--color-text-muted, var(--text-muted));
    text-transform: uppercase;
    letter-spacing: 0.08em;
    padding: 0 var(--space-3);
    margin-bottom: 2px;
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-text-muted, var(--text-muted));
    text-decoration: none;
    transition: all var(--transition-fast);
  }

  .nav-item:hover {
    background: rgba(0, 0, 0, 0.05);
    color: var(--color-text, var(--text));
  }

  .nav-item.active {
    background: var(--color-accent, var(--accent));
    color: white;
  }

  .nav-icon {
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .nav-icon svg {
    width: 100%;
    height: 100%;
  }

  .nav-label {
    font-size: var(--text-sm);
    font-weight: 500;
  }

  .sidebar-footer {
    padding: var(--space-3);
    border-top: 1px solid var(--color-border, var(--border));
  }

  .footer-lang {
    display: flex;
    justify-content: center;
    padding: 0 var(--space-3) var(--space-2);
  }

  .back-link {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-md);
    color: var(--color-text-muted, var(--text-muted));
    text-decoration: none;
    font-size: var(--text-sm);
    transition: all var(--transition-fast);
  }

  .back-link:hover {
    background: rgba(0, 0, 0, 0.05);
    color: var(--color-text, var(--text));
  }

  .back-link svg {
    width: 16px;
    height: 16px;
  }

  .main-content {
    flex: 1;
    /* Bottom padding clears the fixed command bar (38px) so page content and
       scroll never hide behind it. */
    padding: var(--space-5);
    padding-bottom: calc(var(--space-5) + 38px);
    overflow-y: auto;
  }

  /* Print: drop the app chrome so printed sheets (e.g. the per-table QR sheet)
     use the full page — otherwise the sidebar nav bleeds onto the paper. */
  @media print {
    .sidebar {
      display: none;
    }
    .main-content {
      padding: 0;
      overflow: visible;
    }
    .admin-layout {
      display: block;
    }
  }

  @media (max-width: 768px) {
    .admin-layout {
      flex-direction: column;
    }

    .sidebar {
      width: 100%;
      height: auto;
      position: relative;
    }

    .nav {
      flex-direction: row;
      overflow-x: auto;
      padding: var(--space-2);
    }

    .nav-group {
      flex-direction: row;
      gap: var(--space-1);
    }

    .nav-group-label {
      display: none;
    }

    .nav-item {
      flex-shrink: 0;
    }

    .sidebar-footer {
      display: none;
    }
  }
</style>
