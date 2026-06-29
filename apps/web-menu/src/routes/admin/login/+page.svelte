<script lang="ts">
  import { goto } from '$app/navigation';
  import { api } from '../../../../convex/_generated/api';
  import { useMutation } from '$lib/convex';
  import { setSession, landingFor, type Role } from '$lib/auth/session';
  import { t } from '$lib/i18n/store';
  import { get } from 'svelte/store';

  const login = useMutation(api.auth.login);

  let email = '';
  let password = '';
  let error = '';
  let submitting = false;

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (submitting) return;
    error = '';
    submitting = true;
    try {
      const result = await login({ email, password });
      setSession({
        token: result.token,
        expiresAt: result.expiresAt,
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          role: result.user.role as Role,
        },
      });
      await goto(landingFor(result.user.role as Role));
    } catch (e) {
      error = e instanceof Error ? e.message : get(t).atLoginFailed;
    } finally {
      submitting = false;
    }
  }
</script>

<svelte:head>
  <title>{$t.atLoginPageTitle}</title>
</svelte:head>

<div class="login-page">
  <div class="login-card">
    <h1 class="login-title">{$t.atLoginHeading}</h1>
    <p class="login-subtitle">{$t.atLoginSubtitle}</p>

    <form on:submit={handleSubmit}>
      {#if error}
        <div class="error-message">{error}</div>
      {/if}

      <div class="field">
        <label for="email">{$t.atLoginEmail}</label>
        <input
          type="email"
          id="email"
          name="email"
          bind:value={email}
          required
          autocomplete="username"
        />
      </div>

      <div class="field">
        <label for="password">{$t.atLoginPassword}</label>
        <input
          type="password"
          id="password"
          name="password"
          bind:value={password}
          required
          autocomplete="current-password"
        />
      </div>

      <button type="submit" class="login-button" disabled={submitting}>
        {submitting ? $t.atLoginSubmitting : $t.atLoginSubmit}
      </button>
    </form>
  </div>
</div>

<style>
  .login-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
    background: #FAFAF8;
    font-family: Inter, system-ui, sans-serif;
  }

  .login-card {
    width: 100%;
    max-width: 360px;
    padding: 2.5rem;
    background: white;
    border-radius: 0.75rem;
    border: 1px solid #E8E8E4;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }

  .login-title {
    font-family: "Cormorant Garamond", Georgia, serif;
    font-size: 1.75rem;
    font-weight: 600;
    color: #2C2C2C;
    text-align: center;
    margin-bottom: 0.25rem;
  }

  .login-subtitle {
    text-align: center;
    font-size: 0.875rem;
    color: #6B6B6B;
    margin-bottom: 1.5rem;
  }

  .error-message {
    padding: 0.75rem;
    background: #FEF2F2;
    color: #DC2626;
    border-radius: 0.5rem;
    font-size: 0.875rem;
    margin-bottom: 1rem;
    text-align: center;
  }

  .field {
    margin-bottom: 1.25rem;
  }

  .field label {
    display: block;
    font-size: 0.8125rem;
    font-weight: 500;
    color: #2C2C2C;
    margin-bottom: 0.375rem;
  }

  .field input {
    width: 100%;
    padding: 0.625rem 0.75rem;
    border: 1px solid #E8E8E4;
    border-radius: 0.5rem;
    font-size: 1rem;
    font-family: inherit;
    color: #2C2C2C;
    background: white;
    transition: border-color 0.15s ease;
    box-sizing: border-box;
  }

  .field input:focus {
    outline: none;
    border-color: #C41E3A;
    box-shadow: 0 0 0 3px rgba(196, 30, 58, 0.1);
  }

  .login-button {
    width: 100%;
    padding: 0.75rem;
    background: #2C2C2C;
    color: white;
    border: none;
    border-radius: 0.5rem;
    font-size: 0.9375rem;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  .login-button:hover {
    background: #1a1a1a;
  }

  .login-button:active {
    transform: scale(0.99);
  }
</style>
