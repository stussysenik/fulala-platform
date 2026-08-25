<script lang="ts">
	/**
	 * web-site's admin login is now the shared LoginPage — one component,
	 * identical in both apps. It mints a four-role server session and routes by
	 * role, so this file is just a thin re-export.
	 */
	import { LoginPage } from '@fulala/admin';
</script>

<LoginPage />
