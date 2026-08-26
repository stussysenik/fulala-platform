<script lang="ts">
	/**
	 * Seasons admin route (web-site) — mounts the shared SeasonsPage from
	 * @fulala/admin. Both apps route to the same page.
	 */
	import { SeasonsPage, t } from '@fulala/admin';
</script>

<svelte:head>
	<title>{$t.seasonListTitle} — {$t.adminBadge}</title>
</svelte:head>

<SeasonsPage />
