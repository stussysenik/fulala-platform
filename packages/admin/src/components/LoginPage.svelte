<script lang="ts">
	/**
	 * Shared admin login. Uses the four-role `adminSession` model: `api.auth.login`
	 * mints a server session, `setSession` holds it (localStorage-mirrored), and
	 * `landingFor` routes kitchen → board, everyone else → dashboard. Identical in
	 * both apps — styled with the admin's own scoped tokens, no Tailwind/UnoCSS.
	 */
	import { goto } from '$app/navigation';
	import { useMutation } from '@fulala/convex';
	import { api } from '$convex/_generated/api';
	import { setSession, landingFor, type Role } from '@fulala/convex';
	import { t } from '../i18n/store';

	let email = $state('');
	let password = $state('');
	let error = $state('');
	let submitting = $state(false);

	const login = useMutation(api.auth.login);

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
			error = e instanceof Error ? e.message : $t.atLoginFailed;
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head>
	<title>{$t.atLoginPageTitle} · Fulala</title>
</svelte:head>

<div class="login-page">
	<div class="login-card">
		<h1 class="login-title">{$t.atLoginHeading}</h1>
		<p class="login-subtitle">{$t.atLoginSubtitle}</p>

		<form onsubmit={handleSubmit}>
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
		background: color-mix(in oklab, var(--muted, #666) 6%, transparent);
	}

	.login-card {
		width: 100%;
		max-width: 22rem;
		padding: 2.5rem;
		background: var(--surface, #fff);
		border-radius: 0.75rem;
		border: 1px solid var(--border, #e5e5e5);
		box-shadow: 0 1px 3px rgb(0 0 0 / 0.04);
	}

	.login-title {
		font-size: 1.6rem;
		font-weight: 700;
		color: var(--text, #1a1a1a);
		text-align: center;
		margin: 0;
	}

	.login-subtitle {
		text-align: center;
		font-size: 0.875rem;
		color: var(--muted, #666);
		margin: 0.35rem 0 1.5rem;
	}

	.error-message {
		padding: 0.7rem;
		background: color-mix(in oklab, #b3261e 12%, transparent);
		color: #b3261e;
		border-radius: 0.5rem;
		font-size: 0.85rem;
		margin-bottom: 1rem;
		text-align: center;
	}

	.field {
		margin-bottom: 1.1rem;
	}

	.field label {
		display: block;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--text, #1a1a1a);
		margin-bottom: 0.35rem;
	}

	.field input {
		width: 100%;
		padding: 0.6rem 0.7rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.5rem;
		font-size: 0.95rem;
		font-family: inherit;
		color: var(--text, #1a1a1a);
		background: var(--surface, #fff);
		box-sizing: border-box;
	}

	.field input:focus {
		outline: none;
		border-color: var(--accent, #2563eb);
		box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent, #2563eb) 25%, transparent);
	}

	.login-button {
		width: 100%;
		padding: 0.7rem;
		margin-top: 0.3rem;
		background: var(--accent, #2563eb);
		color: #fff;
		border: 0;
		border-radius: 0.5rem;
		font-size: 0.9rem;
		font-weight: 600;
		font-family: inherit;
		cursor: pointer;
	}

	.login-button:hover {
		background: color-mix(in oklab, var(--accent, #2563eb) 85%, #000);
	}

	.login-button:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}
</style>
