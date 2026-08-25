<script lang="ts">
	/**
	 * The admin layout is now the shared AdminShell — one component, identical in
	 * both apps. The ConvexClientProvider supplies the client the shared hooks
	 * read from context; the shell owns auth gating, nav, and chrome. Nothing
	 * app-specific lives in this file.
	 */
	import { ConvexClientProvider } from '@fulala/convex';
	import { AdminShell } from '@fulala/admin';
</script>

<ConvexClientProvider>
	<AdminShell>
		<slot />
	</AdminShell>
</ConvexClientProvider>
