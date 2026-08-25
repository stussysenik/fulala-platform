<script lang="ts">
	/**
	 * Shared admin logout. Clears the local session immediately (that's what signs
	 * you out), then best-effort revokes the server session, then routes to login.
	 * Identical in both apps.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	// $app/environment keeps this out of SSR; logout is a client action.
	import { browser } from '$app/environment';
	import { useMutation } from '@fulala/convex';
	import { api } from '$convex/_generated/api';
	import { adminSession, clearSession } from '@fulala/convex';
	import { get } from 'svelte/store';
	import { t } from '../i18n/store';

	const logout = useMutation(api.auth.logout);

	onMount(async () => {
		if (!browser) return;
		const token = get(adminSession)?.token;
		clearSession();
		if (token) {
			try {
				await logout({ token });
			} catch {
				// ignore — the token is gone locally regardless
			}
		}
		await goto('/admin/login');
	});
</script>

<p class="signing-out">{$t.adminLogoutPageSigningOut}</p>

<style>
	.signing-out {
		padding: 2rem;
		font-family: inherit;
		color: var(--muted, #666);
	}
</style>
