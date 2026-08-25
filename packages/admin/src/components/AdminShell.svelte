<script lang="ts">
	/**
	 * The shared admin shell — sidebar nav, user/env chrome, command bar and
	 * palette, client route guard. ONE component dropped into each app's
	 * /admin layout; both route to an identical command center.
	 *
	 * It is self-contained: admin-scoped i18n, admin session (four-role auth),
	 * and the nav data all come from the shared packages. The only thing it
	 * leans on the host app for is SvelteKit routing ($app/*), which resolves
	 * through the consumer's own SvelteKit plugin.
	 */
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { browser } from '$app/environment';
	import { env as publicEnv } from '$env/dynamic/public';
	import { adminSession, type Role } from '@fulala/convex';
	import { t, toggleLang } from '../i18n/store';
	import { adminNav } from '../nav/adminNav';
	import { type Command } from '../stores/commandPalette';
	import LanguageToggle from './chrome/AdminLanguageToggle.svelte';
	import CommandPalette from './chrome/CommandPalette.svelte';
	import CommandBar from './chrome/CommandBar.svelte';

	// Resolve nav labels reactively through $t so they follow the active language.
	// The structure (groups, items, roles) is the single source of truth in
	// adminNav — this just maps i18n keys to live strings.
	const navGroups = $derived(
		adminNav.map((g) => ({
			label: $t[g.key as keyof typeof $t],
			items: g.items.map((i) => ({
				href: i.href,
				label: $t[i.key as keyof typeof $t],
				icon: i.icon,
				roles: i.roles,
			})),
		}))
	);

	// page.url.pathname is typed as a per-app union of registered route literals.
	// That union differs between apps (web-site has no /admin/board), so we widen
	// to string — at runtime it's always a string, and every comparison below is
	// just string-includes against a few known admin prefixes.
	const currentPath = $derived(page.url.pathname as string);
	// Login/logout render bare (no admin chrome) and are exempt from the guard.
	const isAuthPage = $derived(currentPath === '/admin/login' || currentPath === '/admin/logout');
	const role = $derived($adminSession?.user.role);

	// Client route guard (UX layer). Unauthenticated → login; kitchen is board-only.
	$effect(() => {
		if (!browser || isAuthPage) return;
		if (!$adminSession) {
			goto('/admin/login');
		} else if (role === 'kitchen' && currentPath !== '/admin/board') {
			goto('/admin/board');
		}
	});

	// Only the groups/items this role may use.
	const visibleGroups = $derived(
		role
			? navGroups
					.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role as Role)) }))
					.filter((g) => g.items.length > 0)
			: []
	);

	// Flat list of every nav target this role can reach — the source for both the
	// current-section label and the palette's "Go to" commands.
	const navItems = $derived(visibleGroups.flatMap((g) => g.items));

	// Which section is the user in? Exact match first, else the longest href the
	// path sits under (so /admin/displays/compose/x still reads "Displays").
	const currentSection = $derived(
		navItems.find((i) => i.href === currentPath)?.label ??
			navItems
				.filter((i) => i.href !== '/admin' && currentPath.startsWith(`${i.href}/`))
				.sort((a, b) => b.href.length - a.href.length)[0]?.label ??
			navItems.find((i) => i.href === '/admin')?.label ??
			''
	);

	// Command palette (cmd+K): every reachable page as a "Go to", plus chrome
	// actions. Pure data — CommandPalette just searches and runs these.
	const commands = $derived<Command[]>([
		...navItems.map((i) => ({
			id: `go:${i.href}`,
			label: i.label,
			group: $t.cmdkGroupGoTo,
			keywords: i.href,
			run: () => goto(i.href),
		})),
		{
			id: 'act:lang',
			label: $t.cmdkActionToggleLang,
			group: $t.cmdkGroupActions,
			run: () => toggleLang(),
		},
		{
			id: 'act:menu',
			label: $t.cmdkActionBackToMenu,
			group: $t.cmdkGroupActions,
			run: () => goto('/'),
		},
		{
			id: 'act:logout',
			label: $t.cmdkActionLogout,
			group: $t.cmdkGroupActions,
			run: () => goto('/admin/logout'),
		},
	]);

	// Environment safety banner: derived deterministically from the Convex URL
	// the client writes to. Amber = dev sandbox, red = production.
	const convexUrl: string = import.meta.env.VITE_CONVEX_URL || publicEnv.PUBLIC_CONVEX_URL || '';
	const isSandbox: boolean =
		/127\.0\.0\.1|localhost|local-/.test(convexUrl) || convexUrl.includes('focused-giraffe-228');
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
				{isSandbox ? 'SANDBOX' : 'PRODUCTION'}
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
					{$t.adminBackToMenu}
				</a>
				<a href="/admin/logout" class="back-link" data-sveltekit-preload-data="off">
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
		margin: var(--space-2, 0.5rem) var(--space-3, 0.75rem) 0;
		padding: 6px 10px;
		border-radius: var(--radius-sm, 0.375rem);
		background: rgba(0, 0, 0, 0.04);
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.user-name {
		font-size: var(--text-sm, 0.875rem);
		font-weight: 600;
		color: var(--color-text, var(--text, #1a1a1a));
	}

	.user-role {
		font-size: 0.6875rem;
		font-weight: 600;
		color: var(--color-text-muted, var(--text-muted, #525252));
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}

	.admin-layout {
		display: flex;
		min-height: 100vh;
		background: var(--color-bg, var(--bg, #fafafa));
	}

	.sidebar {
		width: 220px;
		background: var(--color-surface, var(--surface, #fff));
		border-right: 1px solid var(--color-border, var(--border, #e5e5e5));
		display: flex;
		flex-direction: column;
		position: sticky;
		top: 0;
		height: 100vh;
	}

	.sidebar-header {
		padding: var(--space-4, 1rem);
		border-bottom: 1px solid var(--color-border, var(--border, #e5e5e5));
		display: flex;
		align-items: center;
		gap: var(--space-2, 0.5rem);
	}

	.logo {
		font-size: var(--text-xl, 1.25rem);
		font-weight: 700;
		color: var(--color-text, var(--text, #1a1a1a));
		text-decoration: none;
	}

	.admin-badge {
		font-size: var(--text-xs, 0.75rem);
		font-weight: 600;
		color: var(--color-accent, var(--accent, #2563eb));
		background: rgba(37, 99, 235, 0.1);
		padding: 2px 6px;
		border-radius: var(--radius-sm, 0.375rem);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.env-banner {
		margin: var(--space-2, 0.5rem) var(--space-3, 0.75rem) 0;
		padding: 4px 10px;
		border-radius: var(--radius-sm, 0.375rem);
		font-size: var(--text-xs, 0.75rem);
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
		padding: var(--space-3, 0.75rem);
		display: flex;
		flex-direction: column;
		gap: var(--space-3, 0.75rem);
	}

	.nav-group {
		display: flex;
		flex-direction: column;
		gap: var(--space-1, 0.25rem);
	}

	.nav-group-label {
		font-size: 0.6875rem;
		font-weight: 600;
		color: var(--color-text-muted, var(--text-muted, #525252));
		text-transform: uppercase;
		letter-spacing: 0.08em;
		padding: 0 var(--space-3, 0.75rem);
		margin-bottom: 2px;
	}

	.nav-item {
		display: flex;
		align-items: center;
		gap: var(--space-3, 0.75rem);
		padding: var(--space-2, 0.5rem) var(--space-3, 0.75rem);
		border-radius: var(--radius-md, 0.5rem);
		color: var(--color-text-muted, var(--text-muted, #525252));
		text-decoration: none;
		transition: all 120ms ease;
	}

	.nav-item:hover {
		background: rgba(0, 0, 0, 0.05);
		color: var(--color-text, var(--text, #1a1a1a));
	}

	.nav-item.active {
		background: var(--color-accent, var(--accent, #2563eb));
		color: white;
	}

	.nav-label {
		font-size: var(--text-sm, 0.875rem);
		font-weight: 500;
	}

	.sidebar-footer {
		padding: var(--space-3, 0.75rem);
		border-top: 1px solid var(--color-border, var(--border, #e5e5e5));
	}

	.footer-lang {
		display: flex;
		justify-content: center;
		padding: 0 var(--space-3, 0.75rem) var(--space-2, 0.5rem);
	}

	.back-link {
		display: flex;
		align-items: center;
		gap: var(--space-2, 0.5rem);
		padding: var(--space-2, 0.5rem) var(--space-3, 0.75rem);
		border-radius: var(--radius-md, 0.5rem);
		color: var(--color-text-muted, var(--text-muted, #525252));
		text-decoration: none;
		font-size: var(--text-sm, 0.875rem);
		transition: all 120ms ease;
	}

	.back-link:hover {
		background: rgba(0, 0, 0, 0.05);
		color: var(--color-text, var(--text, #1a1a1a));
	}

	.main-content {
		flex: 1;
		padding: var(--space-5, 1.25rem);
		padding-bottom: calc(var(--space-5, 1.25rem) + 38px);
		overflow-y: auto;
	}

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
			padding: var(--space-2, 0.5rem);
		}

		.nav-group {
			flex-direction: row;
			gap: var(--space-1, 0.25rem);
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
