<script lang="ts">
	/**
	 * Seasons admin route — mounts the shared SeasonsPage from @fulala/admin.
	 * Both apps (web-menu, web-site) route to the same page.
	 */
	import { SeasonsPage } from '@fulala/admin';

	// Pull seasonListTitle + adminBadge from the ADMIN i18n store (not guest).
	import { t } from '@fulala/admin';
</script>

<svelte:head>
	<title>{$t.seasonListTitle} — {$t.adminBadge}</title>
</svelte:head>

<SeasonsPage />
