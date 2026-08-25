<script lang="ts">
	/**
	 * The admin layout is now the shared AdminShell — one component, identical
	 * in both apps. All chrome (sidebar nav, user/env, command bar + palette)
	 * and the client route guard live in @fulala/admin; this file just mounts it.
	 */
	import { AdminShell } from '@fulala/admin';
</script>

<AdminShell>
	<slot />
</AdminShell>
