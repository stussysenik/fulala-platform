<script lang="ts">
	/**
	 * Shared admin logout. Clears the local session, best-effort revokes the
	 * server session, routes to login. Identical in both apps.
	 */
	import { LogoutPage } from '@fulala/admin';
</script>

<LogoutPage />
