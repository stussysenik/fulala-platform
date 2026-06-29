<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { api } from '../../../../convex/_generated/api';
  import { useMutation } from '$lib/convex';
  import { adminSession, clearSession } from '$lib/auth/session';
  import { get } from 'svelte/store';
  import { t } from '$lib/i18n/store';

  const logout = useMutation(api.auth.logout);

  onMount(async () => {
    const token = get(adminSession)?.token;
    clearSession();
    // Best-effort server-side session revoke; local clear already signed us out.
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

<p style="padding:2rem;font-family:Inter,system-ui,sans-serif;color:#6B6B6B;">
  {$t.adminLogoutPageSigningOut}
</p>
